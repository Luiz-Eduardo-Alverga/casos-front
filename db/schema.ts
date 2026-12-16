import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { FiltroResumoItem } from "@/lib/types/filtros-resumo";

/** Valores além de `not_started` devem espelhar o `CREATE TYPE ... AS ENUM` do banco. */
export const statusTypeEnum = pgEnum("status_type", [
  "Em desenvolvimento",
  "Em teste",
  "Em homologação",
  "Em certificação",
  "Concluído",
]);

export const docStatusEnum = pgEnum("doc_status", [
  "rascunho",
  "publicado",
  "desatualizado",
]);

export const docLinkTypeEnum = pgEnum("doc_link_type", [
  "acquirer",
  "product",
  "client",
  "case",
]);

export const docActionEnum = pgEnum("doc_action", [
  "created",
  "updated",
  "published",
  "archived",
]);

export const acquirers = pgTable("acquirers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  logoUrl: text("logo_url"),
  has4g: boolean("has_4g").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const devices = pgTable("devices", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const versions = pgTable("versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  name: text("name").notNull(),
});

export const acquirerStatus = pgTable("acquirer_status", {
  id: uuid("id").primaryKey().defaultRandom(),
  acquirerId: uuid("acquirer_id")
    .notNull()
    .references(() => acquirers.id),
  status: statusTypeEnum("status").notNull().default("Em homologação"),
  currentVersionId: uuid("current_version_id")
    .notNull()
    .references(() => versions.id),
  nextVersionId: uuid("next_version_id").references(() => versions.id),
  deliveryDate: date("delivery_date"),
  recommendedDeviceId: uuid("recommended_device_id").references(
    () => devices.id,
  ),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  sortOrder: integer("sort_order").default(999),
  isActive: boolean("is_active").notNull().default(true),
  obs: text("obs"),
});

export const acquirerCompatibleDevices = pgTable(
  "acquirer_compatible_devices",
  {
    statusId: uuid("status_id")
      .notNull()
      .references(() => acquirerStatus.id),
    deviceId: uuid("device_id")
      .notNull()
      .references(() => devices.id),
    androidVersion: text("android_version"),
  },
  (t) => [
    primaryKey({
      columns: [t.statusId, t.deviceId],
      name: "acquirer_compatible_devices_pkey",
    }),
  ],
);

/** Usuário espelhado da Soft Flow (fonte de identidade: `legacy_user_id`). */
export const appUsers = pgTable("app_users", {
  id: uuid("id").primaryKey().defaultRandom(),
  legacyUserId: integer("legacy_user_id").notNull().unique(),
  email: text("email").notNull().unique(),
  nome: text("nome").notNull(),
  setor: text("setor").notNull(),
  usuarioGrupoId: text("usuario_grupo_id").notNull(),
  /** Caminho no Supabase Storage (`user-avatars`); URL assinada gerada na leitura. */
  avatarPath: text("avatar_path"),
  avatarUpdatedAt: timestamp("avatar_updated_at", { withTimezone: true }),
  /** DM Discord ao abrir/clonar caso ou report. Ausente em `app_users` = envia. */
  receberNotificacaoDiscord: boolean("receber_notificacao_discord")
    .notNull()
    .default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const docCategories = pgTable("doc_categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const docs = pgTable(
  "docs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    summary: text("summary"),
    contentMd: text("content_md").notNull().default(""),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => docCategories.id, { onDelete: "restrict" }),
    status: docStatusEnum("status").notNull().default("rascunho"),
    sector: text("sector"),
    ownerUserId: uuid("owner_user_id").references(() => appUsers.id, {
      onDelete: "set null",
    }),
    reviewDueAt: date("review_due_at"),
    createdBy: uuid("created_by").references(() => appUsers.id),
    updatedBy: uuid("updated_by").references(() => appUsers.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index("docs_category_id_idx").on(t.categoryId),
    index("docs_status_idx").on(t.status),
    index("docs_owner_user_id_idx").on(t.ownerUserId),
  ],
);

export const docTags = pgTable("doc_tags", {
  id: uuid("id").primaryKey().defaultRandom(),
  label: text("label").notNull().unique(),
});

export const docTagLinks = pgTable(
  "doc_tag_links",
  {
    docId: uuid("doc_id")
      .notNull()
      .references(() => docs.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => docTags.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({
      columns: [t.docId, t.tagId],
      name: "doc_tag_links_pkey",
    }),
    index("doc_tag_links_tag_id_idx").on(t.tagId),
  ],
);

export const docLinks = pgTable(
  "doc_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    docId: uuid("doc_id")
      .notNull()
      .references(() => docs.id, { onDelete: "cascade" }),
    entityType: docLinkTypeEnum("entity_type").notNull(),
    /**
     * `entity_id` é texto e não FK de propósito: produto, cliente e caso vivem
     * na API Soft Flow legada. `entity_label` é cache para listar sem N chamadas.
     */
    entityId: text("entity_id").notNull(),
    entityLabel: text("entity_label").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [
    index("doc_links_doc_id_idx").on(t.docId),
    index("doc_links_entity_type_entity_id_idx").on(
      t.entityType,
      t.entityId,
    ),
  ],
);

export const docActivity = pgTable("doc_activity", {
  id: uuid("id").primaryKey().defaultRandom(),
  docId: uuid("doc_id")
    .notNull()
    .references(() => docs.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => appUsers.id),
  action: docActionEnum("action").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

/** Módulo/categoria para agrupar permissões na UI (matriz por papel). */
export const permissionModules = pgTable("permission_modules", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const permissions = pgTable("permissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  moduleId: uuid("module_id")
    .notNull()
    .references(() => permissionModules.id, { onDelete: "restrict" }),
  code: text("code").notNull().unique(),
  label: text("label").notNull(),
  description: text("description"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const roles = pgTable("roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  description: text("description"),
  /** Menor valor = mais autoridade (1 = topo). Usado na delegação de perfis. */
  hierarchyLevel: integer("hierarchy_level").notNull().default(999),
});

export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: uuid("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({
      columns: [t.roleId, t.permissionId],
      name: "role_permissions_pkey",
    }),
  ],
);

export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => appUsers.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({
      columns: [t.userId, t.roleId],
      name: "user_roles_pkey",
    }),
  ],
);

/** Preferências de filtros resumidos por usuário (visão colapsada do card de filtros de casos). */
export const userCasesFiltersPreferences = pgTable(
  "user_cases_filters_preferences",
  {
    userId: uuid("user_id")
      .notNull()
      .primaryKey()
      .references(() => appUsers.id, { onDelete: "cascade" }),
    filtrosResumo: jsonb("filtros_resumo")
      .$type<FiltroResumoItem[]>()
      .notNull()
      .default([
        { field: "produto", colSpan: 1 },
        { field: "versao", colSpan: 1 },
        { field: "status_ids", colSpan: 2 },
      ]),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
);

/** Metadados de anexos de caso (arquivos no Supabase Storage; `caso_registro` = ID na API externa). */
export const caseAttachments = pgTable(
  "case_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    casoRegistro: integer("caso_registro").notNull(),
    bucket: text("bucket").notNull().default("casos-anexos"),
    path: text("path").notNull().unique(),
    filenameOriginal: text("filename_original").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    kind: text("kind").notNull(),
    createdBy: uuid("created_by").references(() => appUsers.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [index("case_attachments_caso_registro_idx").on(t.casoRegistro)],
);

/* ─── Conector do Claude (docs/conector-claude) ─────────────────────────── */

/** Clientes OAuth registrados por DCR (só o Claude; `redirect_uris` da lista permitida). */
export const oauthClientes = pgTable("oauth_clientes", {
  id: text("id").primaryKey(),
  nome: text("nome").notNull(),
  redirectUris: text("redirect_uris").array().notNull(),
  criadoEm: timestamp("criado_em", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * Conexão de uma pessoa com o Claude. Guarda o token Soft Flow próprio da conexão (cifrado)
 * e os tokens OAuth entregues ao Claude (só hash SHA-256). Uma conexão ativa por pessoa e tipo de
 * cliente (decisão #25).
 */
export const claudeConexoes = pgTable(
  "claude_conexoes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    appUserId: uuid("app_user_id")
      .notNull()
      .references(() => appUsers.id, { onDelete: "cascade" }),
    clienteId: text("cliente_id")
      .notNull()
      .references(() => oauthClientes.id, { onDelete: "cascade" }),
    legacyTokenCifrado: text("legacy_token_cifrado").notNull(),
    legacyTokenAtualizadoEm: timestamp("legacy_token_atualizado_em", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    accessTokenHash: text("access_token_hash").unique(),
    accessExpiraEm: timestamp("access_expira_em", { withTimezone: true }),
    refreshTokenHash: text("refresh_token_hash").unique(),
    refreshExpiraEm: timestamp("refresh_expira_em", { withTimezone: true }),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    ultimoUsoEm: timestamp("ultimo_uso_em", { withTimezone: true }),
    revogadoEm: timestamp("revogado_em", { withTimezone: true }),
    /** 'usuario' | 'expirado' | 'reconectou' */
    motivoRevogacao: text("motivo_revogacao"),
    /** `TIPOS_CLIENTE` (lib/conector-claude/config.ts); uma conexão ativa por pessoa e tipo (decisões #25 e #43). */
    tipoCliente: text("tipo_cliente").notNull().default("claude"),
  },
  (t) => [index("claude_conexoes_app_user_id_idx").on(t.appUserId)],
);

/** Código de autorização OAuth (uso único, 5 minutos), guardado só como hash. */
export const oauthCodigos = pgTable("oauth_codigos", {
  codigoHash: text("codigo_hash").primaryKey(),
  clienteId: text("cliente_id")
    .notNull()
    .references(() => oauthClientes.id, { onDelete: "cascade" }),
  conexaoId: uuid("conexao_id")
    .notNull()
    .references(() => claudeConexoes.id, { onDelete: "cascade" }),
  redirectUri: text("redirect_uri").notNull(),
  codeChallenge: text("code_challenge").notNull(),
  expiraEm: timestamp("expira_em", { withTimezone: true }).notNull(),
  usadoEm: timestamp("usado_em", { withTimezone: true }),
  criadoEm: timestamp("criado_em", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Prévia de caso montada pelo conector (15 minutos; `caso_registro` preenchido ao abrir). */
export const claudePreviasCaso = pgTable(
  "claude_previas_caso",
  {
    id: text("id").primaryKey(),
    conexaoId: uuid("conexao_id")
      .notNull()
      .references(() => claudeConexoes.id, { onDelete: "cascade" }),
    /** `caso` (softflow_preparar_caso), `lote` (softflow_preparar_casos) ou `edicao` (softflow_preparar_edicao). */
    tipo: text("tipo").notNull().default("caso"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    resumo: jsonb("resumo").$type<Record<string, unknown>>().notNull(),
    expiraEm: timestamp("expira_em", { withTimezone: true }).notNull(),
    casoRegistro: integer("caso_registro"),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("claude_previas_caso_conexao_id_idx").on(t.conexaoId)],
);
