import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import { Logger } from "@nestjs/common";
import { Server, Socket } from "socket.io";

export const SOCKET_EVENTS = {
  // Client → Server
  JOIN_ROOM: "join_room",
  LEAVE_ROOM: "leave_room",
  SEND_MESSAGE: "send_message",
  // Server → Client
  MESSAGE: "message",
  USER_JOINED: "user_joined",
  USER_LEFT: "user_left",
  ERROR: "error",
} as const;

@WebSocketGateway({
  cors: {
    origin: process.env.SOCKET_CORS_ORIGIN ?? "*",
    credentials: true,
  },
  namespace: "/",
  transports: ["websocket", "polling"],
})
export class SocketGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(SocketGateway.name);

  afterInit(): void {
    this.logger.log("WebSocket Gateway initialised");
  }

  handleConnection(client: Socket): void {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  // ─── Room events ──────────────────────────────────────────────────────────

  @SubscribeMessage(SOCKET_EVENTS.JOIN_ROOM)
  async handleJoinRoom(
    @MessageBody() data: { room: string },
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    try {
      await client.join(data.room);
      client.to(data.room).emit(SOCKET_EVENTS.USER_JOINED, {
        socketId: client.id,
        room: data.room,
      });
      this.logger.log(`${client.id} joined room: ${data.room}`);
    } catch (err) {
      client.emit(SOCKET_EVENTS.ERROR, { message: "Failed to join room" });
      this.logger.error(`handleJoinRoom failed for ${client.id}`, err);
    }
  }

  @SubscribeMessage(SOCKET_EVENTS.LEAVE_ROOM)
  async handleLeaveRoom(
    @MessageBody() data: { room: string },
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    try {
      await client.leave(data.room);
      client.to(data.room).emit(SOCKET_EVENTS.USER_LEFT, {
        socketId: client.id,
        room: data.room,
      });
      this.logger.log(`${client.id} left room: ${data.room}`);
    } catch (err) {
      client.emit(SOCKET_EVENTS.ERROR, { message: "Failed to leave room" });
      this.logger.error(`handleLeaveRoom failed for ${client.id}`, err);
    }
  }

  @SubscribeMessage(SOCKET_EVENTS.SEND_MESSAGE)
  handleSendMessage(
    @MessageBody() data: { room: string; content: string },
    @ConnectedSocket() client: Socket,
  ): void {
    try {
      this.server.to(data.room).emit(SOCKET_EVENTS.MESSAGE, {
        from: client.id,
        room: data.room,
        content: data.content,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      client.emit(SOCKET_EVENTS.ERROR, { message: "Failed to send message" });
      this.logger.error(`handleSendMessage failed for ${client.id}`, err);
    }
  }

  // ─── Join room (for session-based subscriptions) ──────────────────────────
  @SubscribeMessage("join:session")
  async handleJoinSession(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { sessionId: string },
  ): Promise<void> {
    if (!payload?.sessionId) {
      client.emit("error", { message: "sessionId is required" });
      return;
    }

    await client.join(payload.sessionId);
    client.emit("joined:session", { sessionId: payload.sessionId });
  }

  // ─── Leave room ────────────────────────────────────────────────────────────
  @SubscribeMessage("leave:session")
  async handleLeaveSession(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { sessionId: string },
  ): Promise<void> {
    if (!payload?.sessionId) return;

    await client.leave(payload.sessionId);
    this.logger.log(
      `Client ${client.id} left session room: ${payload.sessionId}`,
    );
  }

  // ─── Utility methods (callable from any service) ──────────────────────────

  /** Broadcast an event to ALL connected clients */
  broadcast(event: string, data: unknown): void {
    this.server.emit(event, data);
  }

  /** Emit an event to a specific room */
  emitToRoom(room: string, event: string, data: unknown): void {
    this.server.to(room).emit(event, data);
  }

  /** Emit an event to a specific socket by ID */
  emitToSocket(socketId: string, event: string, data: unknown): void {
    this.server.to(socketId).emit(event, data);
  }
}
