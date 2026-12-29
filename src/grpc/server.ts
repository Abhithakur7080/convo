import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import { eventBus } from "../lib/event-bus";
import {
  formatTimeLabel,
  localDb,
  toChatMessage,
  toForumChannel,
} from "../lib/localdb";

const PROTO_PATH = path.join(process.cwd(), "proto", "chat.proto");
const GRPC_HOST = process.env.GRPC_HOST || "0.0.0.0";
const GRPC_PORT = process.env.GRPC_PORT || "50051";

interface ProtoMessage {
  id: string;
  channel_id: string;
  sender_id: string;
  sender_name: string;
  user_img: string;
  text: string;
  img: string;
  time: string;
  created_at: string;
}

function toProtoMessage(message: ReturnType<typeof toChatMessage>): ProtoMessage {
  return {
    id: message.id,
    channel_id: message.channelId,
    sender_id: message.senderId,
    sender_name: message.senderName,
    user_img: message.userImg,
    text: message.text,
    img: message.img,
    time: message.time,
    created_at: message.createdAt,
  };
}

function startGrpcServer() {
  const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
    keepCase: true,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
  });

  const protoDescriptor = grpc.loadPackageDefinition(
    packageDefinition
  ) as unknown as {
    convo: {
      forum: {
        v1: {
          ForumService: grpc.ServiceClientConstructor;
        };
      };
    };
  };

  const server = new grpc.Server();

  server.addService(protoDescriptor.convo.forum.v1.ForumService.service, {
    async ListChannels(
      _call: grpc.ServerUnaryCall<Record<string, never>, unknown>,
      callback: grpc.sendUnaryData<{
        channels: Array<Record<string, string | number>>;
      }>
    ) {
      try {
        const docs = await localDb.listChannels();
        callback(null, {
          channels: docs.map((doc) => {
            const c = toForumChannel(doc);
            return {
              id: c.id,
              name: c.name,
              description: c.description,
              last_message: c.lastMessage,
              last_sender_name: c.lastSenderName,
              message_count: c.messageCount,
            };
          }),
        });
      } catch (error) {
        callback({
          code: grpc.status.INTERNAL,
          message:
            error instanceof Error ? error.message : "Failed to list channels",
        });
      }
    },

    async ListMessages(
      call: grpc.ServerUnaryCall<{ channel_id?: string }, unknown>,
      callback: grpc.sendUnaryData<{ messages: ProtoMessage[] }>
    ) {
      try {
        const channelId = call.request.channel_id ?? "";
        if (!channelId) {
          callback({
            code: grpc.status.INVALID_ARGUMENT,
            message: "channel_id is required",
          });
          return;
        }

        const docs = await localDb.listMessages(channelId);
        callback(null, {
          messages: docs.map((doc) => toProtoMessage(toChatMessage(doc))),
        });
      } catch (error) {
        callback({
          code: grpc.status.INTERNAL,
          message:
            error instanceof Error ? error.message : "Failed to list messages",
        });
      }
    },

    async SendMessage(
      call: grpc.ServerUnaryCall<
        {
          channel_id?: string;
          sender_id?: string;
          sender_name?: string;
          text?: string;
          img?: string;
          time?: string;
        },
        unknown
      >,
      callback: grpc.sendUnaryData<ProtoMessage>
    ) {
      try {
        const channelId = call.request.channel_id ?? "general";
        const senderId = call.request.sender_id?.trim() || "grpc-guest";
        const senderName = call.request.sender_name?.trim() || "Guest";
        const text = call.request.text?.trim() ?? "";
        const img = call.request.img?.trim() ?? "";
        const time = call.request.time?.trim() || formatTimeLabel();

        if (!text && !img) {
          callback({
            code: grpc.status.INVALID_ARGUMENT,
            message: "Message text or img is required",
          });
          return;
        }

        const channel = await localDb.findChannelById(channelId);
        if (!channel) {
          callback({
            code: grpc.status.NOT_FOUND,
            message: "Channel not found",
          });
          return;
        }

        const {
          message: created,
          channel: updatedChannel,
          lastMessagePreview,
        } = await localDb.createMessage({
          channelId: channel.id,
          senderId,
          senderName,
          userImg: "",
          text,
          img,
          time,
        });

        const message = toChatMessage(created);
        eventBus.emit("forum:message", {
          channelId: channel.id,
          message,
          lastMessage: lastMessagePreview,
          lastSenderName: message.senderName,
          lastMessageTime: message.time,
          messageCount: updatedChannel.messageCount,
        });

        callback(null, toProtoMessage(message));
      } catch (error) {
        callback({
          code: grpc.status.INTERNAL,
          message:
            error instanceof Error ? error.message : "Failed to send message",
        });
      }
    },

    StreamMessages(
      call: grpc.ServerWritableStream<{ channel_id?: string }, ProtoMessage>
    ) {
      const channelId = call.request.channel_id ?? "general";

      const unsubscribe = eventBus.on("forum:message", (payload) => {
        if (payload.channelId === channelId) {
          call.write(toProtoMessage(payload.message));
        }
      });

      call.on("cancelled", unsubscribe);
      call.on("close", unsubscribe);
      call.on("error", unsubscribe);
    },
  });

  const address = `${GRPC_HOST}:${GRPC_PORT}`;
  server.bindAsync(
    address,
    grpc.ServerCredentials.createInsecure(),
    (error, boundPort) => {
      if (error) {
        console.error("Failed to start gRPC server:", error);
        process.exit(1);
      }
      console.log(`Convo Forum gRPC server listening on ${GRPC_HOST}:${boundPort}`);
    }
  );
}

startGrpcServer();
