import { betterAuth } from "better-auth";
import { authDb } from "./database.js";
import { admin as adminPlugin, organization } from "better-auth/plugins";
import { ac, owner, admin as organizationAdmin, member } from "./permissions.js";
import { expo } from "@better-auth/expo";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";



export const auth = betterAuth({
    database: authDb,

    // Dirección del servidor de autenticacion
    baseURL: process.env.BETTER_AUTH_URL,

    // Inicio de sesión con Google
    socialProviders: {
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
            prompt: 'select_account',
        }
    },


    emailAndPassword:{
        enabled: true
    },


    user: {
        additionalFields: {
            platformRole: {
                type: 'string',
                required: false,
                default: 'user',
                input: false
            }
        }
    },



    
    trustedOrigins: [
    "http://localhost:8081",
    "http://127.0.0.1:8081",
    "identidadpem://",

    ...(process.env.NODE_ENV === "development"
        ? ["exp://", "exp://**"]
        : []),

    ...(process.env.NODE_ENV === "production"
        ? [
            "https://app.lopo-plus.com",
            "https://lopo-plus.com",
        ]
        : []),
    ],



    plugins:[
        expo(),
        organization({
            ac,
            roles: {
                owner,
                admin: organizationAdmin,
                member,
            },
            async sendInvitationEmail(){}
        }),
        adminPlugin()
    ],

    hooks: {
    before: createAuthMiddleware(async (ctx) => {
        const session = await getSessionFromCtx(ctx);
        if (!session) return;

        // Protección de listado de miembros
        if (ctx.path === "/organization/list-members") {
            const organizationId =
                ctx.query?.organizationId ??
                session.session.activeOrganizationId;

            if (!organizationId) return;

            const result = await authDb.query(
                `SELECT role FROM "member"
                 WHERE "userId" = $1
                 AND "organizationId" = $2
                 LIMIT 1`,
                [session.user.id, organizationId]
            );

            const role = result.rows[0]?.role;

            if (role !== "owner" && role !== "admin") {
                throw APIError.fromStatus("FORBIDDEN", {
                    message: "No tienes permiso para consultar los miembros."
                });
            }

            return;
        }

        // Protección de eliminación de miembros
        if (ctx.path === "/organization/remove-member") {
            const organizationId =
                ctx.body?.organizationId ??
                session.session.activeOrganizationId;

            const memberIdOrEmail = ctx.body?.memberIdOrEmail;

            if (!organizationId || !memberIdOrEmail) return;

            // Consultar rol del solicitante
            const actorResult = await authDb.query(
                `SELECT role FROM "member"
                 WHERE "userId" = $1
                 AND "organizationId" = $2
                 LIMIT 1`,
                [session.user.id, organizationId]
            );

            const actorRole = actorResult.rows[0]?.role;

            if (actorRole !== "owner" && actorRole !== "admin") {
                throw APIError.fromStatus("FORBIDDEN", {
                    message: "No tienes permiso para eliminar miembros."
                });
            }

            // Buscar al miembro objetivo por ID o correo
            const targetResult = await authDb.query(
                `SELECT m.role
                 FROM "member" m
                 INNER JOIN "user" u ON u.id = m."userId"
                 WHERE m."organizationId" = $1
                 AND (
                    m.id = $2
                    OR u.email = $2
                 )
                 LIMIT 1`,
                [organizationId, memberIdOrEmail]
            );

            const targetRole = targetResult.rows[0]?.role;

            if (!targetRole) return;

            const targetRoles = String(targetRole).split(",");

            // Nadie puede eliminar al owner
            if (targetRoles.includes("owner")) {
                throw APIError.fromStatus("FORBIDDEN", {
                    message: "No puedes eliminar al propietario."
                });
            }

            // Admin solamente puede eliminar members
            if (
                actorRole === "admin" &&
                (targetRoles.length !== 1 || !targetRoles.includes("member"))
            ) {
                throw APIError.fromStatus("FORBIDDEN", {
                    message: "Solo puedes eliminar miembros."
                });
            }
        }

        // Protección de cambio de roles
        if (ctx.path === "/organization/update-member-role") {
            const organizationId =
                ctx.body?.organizationId ??
                session.session.activeOrganizationId;

            if (!organizationId) return;

            const result = await authDb.query(
                `SELECT role FROM "member"
                WHERE "userId" = $1
                AND "organizationId" = $2
                LIMIT 1`,
                [session.user.id, organizationId]
            );

            const actorRole = result.rows[0]?.role;
            const actorRoles = String(actorRole ?? "").split(",");

            if (!actorRoles.includes("owner")) {
                throw APIError.fromStatus("FORBIDDEN", {
                    message: "Solo el propietario puede modificar los roles."
                });
            }
        }


        // Crear invitaciones
        if (ctx.path === "/organization/invite-member") {
        const session = await getSessionFromCtx(ctx);
        if (!session) {
            throw APIError.fromStatus("UNAUTHORIZED");
        }

        const result = await authDb.query<{ role: string }>(
            `SELECT "role"
            FROM "member"
            WHERE "userId" = $1
            AND "organizationId" = $2
            LIMIT 1`,
            [session.user.id, ctx.body.organizationId ?? session.session.activeOrganizationId]
        );

        const actorRole = result.rows[0]?.role;
        const requestedRoles = Array.isArray(ctx.body.role)
            ? ctx.body.role
            : [ctx.body.role ?? "member"];

        if (
            !actorRole ||
            !["owner", "admin"].includes(actorRole) ||
            requestedRoles.some((role: string) => !["member", "admin"].includes(role)) ||
            (actorRole === "admin" && requestedRoles.includes("admin"))
        ) {
            throw new APIError("FORBIDDEN", {
            message: "No tienes permiso para enviar esta invitación.",
            });
        }
        }

        // Listar invitaciones
        if (ctx.path === "/organization/list-invitations") {
        const session = await getSessionFromCtx(ctx);
        if (!session) {
            throw APIError.fromStatus("UNAUTHORIZED");
        }

        const organizationId =
            ctx.query?.organizationId ?? session.session.activeOrganizationId;

        const result = await authDb.query<{ role: string }>(
            `SELECT "role"
            FROM "member"
            WHERE "userId" = $1
            AND "organizationId" = $2
            LIMIT 1`,
            [session.user.id, organizationId]
        );

        if (!["owner", "admin"].includes(result.rows[0]?.role ?? "")) {
            throw new APIError("FORBIDDEN", {
            message: "No tienes permiso para consultar las invitaciones.",
            });
        }
        }

        // Cancelar invitaciones: solo owner
        if (ctx.path === "/organization/cancel-invitation") {
        const session = await getSessionFromCtx(ctx);
        if (!session) {
            throw APIError.fromStatus("UNAUTHORIZED");
        }

        const invitationResult = await authDb.query<{ organizationId: string }>(
            `SELECT "organizationId"
            FROM "invitation"
            WHERE "id" = $1
            LIMIT 1`,
            [ctx.body.invitationId]
        );

        const organizationId = invitationResult.rows[0]?.organizationId;

        // Si no existe, dejamos que Better Auth gestione su error original.
        if (organizationId) {
            const result = await authDb.query<{ role: string }>(
            `SELECT "role"
            FROM "member"
            WHERE "userId" = $1
                AND "organizationId" = $2
            LIMIT 1`,
            [session.user.id, organizationId]
            );

            if (result.rows[0]?.role !== "owner") {
            throw new APIError("FORBIDDEN", {
                message: "Solo el propietario puede cancelar invitaciones.",
            });
            }
        }
        }

    })
    },



})


export type AppUserSession = typeof auth.$Infer.Session;