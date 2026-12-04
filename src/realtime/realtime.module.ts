
import { Module } from "@nestjs/common";

import { WorkspaceModule } from "../workspace/workspace.module.js";
import { RealtimeGateway } from "./realtime.gateway.js";
import { RealtimeService } from "./realtime.service.js";

@Module({
  imports: [WorkspaceModule],
  providers: [RealtimeGateway, RealtimeService],
  exports: [RealtimeService],
})
export class RealtimeModule {}
