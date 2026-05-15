import { Module } from "@nestjs/common";
import { SocketGateway } from "./socket.gateway";

@Module({
  providers: [SocketGateway],
  exports: [SocketGateway], // Export so services can inject and call broadcast/emitToRoom
})
export class SocketModule {}
