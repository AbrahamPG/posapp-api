
import {
  Injectable,
  Logger,
} from "@nestjs/common";
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";

import type { Server, Socket } from "socket.io";

import { auth } from "../core/auth/auth.js";
import { WorkspaceService } from "../workspace/workspace.service.js";
import { RealtimeService } from "./realtime.service.js";

@WebSocketGateway()
@Injectable()
export class RealtimeGateway
  implements
    OnGatewayInit,
    OnGatewayConnection,
    OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(
    private readonly workspaceService: WorkspaceService,
    private readonly realtimeService: RealtimeService,
  ) {}

  afterInit(server: Server) {
    this.realtimeService.setServer(server);
    this.logger.log("Realtime Gateway inicializado");
  }

  async handleConnection(client: Socket) {
    try {
      // 1. Obtener la cookie enviada por la aplicación móvil.
      const cookie = client.handshake.headers.cookie;

      if (!cookie) {
        throw new Error("No se proporcionaron credenciales");
      }

      // 2. Validar la sesión mediante Better Auth.
      const session = await auth.api.getSession({
        headers: new Headers({
          cookie,
        }),
      });

      if (!session) {
        throw new Error("Sesión inválida o expirada");
      }

      // 3. Obtener la organización activa desde la sesión.
      const tenantId = session.session.activeOrganizationId;
      const userId = session.user.id;

      if (!tenantId) {
        throw new Error("No existe una organización activa");
      }

      // 4. Comprobar los permisos del usuario.
      await this.workspaceService.assertWorkspaceAccess(
        tenantId,
        userId,
        "kitchen",
      );

      // 5. Entrar únicamente a la sala autorizada.
      const room = `organization:${tenantId}:workspace:kitchen`;

      await client.join(room);

      this.logger.log(
        `Cliente ${client.id} conectado a cocina de ${tenantId}`,
      );
    } catch (error) {
      this.logger.warn(
        `Conexión rechazada: ${error instanceof Error ? error.message : "Error desconocido"}`,
      );

      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Cliente ${client.id} desconectado`);
  }
}
