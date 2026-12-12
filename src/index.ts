// Composition root: config -> store -> client -> handlers. No feature
// logic lives here. Command registration is NOT done at startup; only
// `npm run sync:commands` registers commands (overwrite sync), so a
// restart never resurrects commands that were deliberately removed.
import { Client, GatewayIntentBits, Partials } from "discord.js";
import { ConfigError, getConfig, requireConfig } from "./config/env.js";
import { MabusabaStore } from "./platform/store.js";
import { logger } from "./platform/logger.js";
import { handleChatInputCommand } from "./discord/commands.js";
import { registerEvents } from "./discord/events.js";
import { reschedulePolls } from "./discord/poll.js";
import { rescheduleRecruits } from "./discord/recruit.js";
import { rescheduleTimers } from "./discord/timer.js";
import { EMBED_COLOR_ERROR, buildEmbed } from "./discord/embeds.js";
import { logCommandExec } from "./platform/command-log.js";
import { attachReadyWatchdog } from "./discord/watchdog.js";
import { startPresenceCycle } from "./discord/presence-cycle.js";
import { OpsScheduler } from "./domain/scheduler.js";
import { createScheduleExecutor } from "./discord/announce.js";

function main(): void {
  let config;
  try {
    config = getConfig();
    requireConfig(config, ["discordToken"]);
  } catch (error) {
    if (error instanceof ConfigError) {
      logger.error(`Configuration error: ${error.message}`);
      process.exit(1);
    }
    throw error;
  }

  const store = new MabusabaStore(config.dataDir, config.dbBackupRetention);

  // The privileged GuildMembers intent is opt-in (see config/env.ts).
  const intents = [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages];
  if (config.enableGuildMembersIntent) {
    intents.push(GatewayIntentBits.GuildMembers);
  } else {
    logger.warn(
      "ENABLE_GUILD_MEMBERS_INTENT is not set: welcome messages, auto-roles and join/leave stats will not fire.",
    );
  }

  const client = new Client({
    intents,
    partials: [
      Partials.Message,
      Partials.Channel,
      Partials.GuildMember,
      Partials.User,
    ],
  });

  const stopWatchdog = attachReadyWatchdog(client);

  const scheduler = new OpsScheduler({
    store,
    execute: createScheduleExecutor(client, store),
    onError: (schedule, error) => {
      logger.error(`scheduled job failed (${schedule.id})`, error);
    },
    onTickError: (error) => logger.error("scheduler tick failed", error),
  });

  client.once("clientReady", () => {
    logger.info(`Logged in as ${client.user?.tag}`);
    startPresenceCycle(client);
    for (const [name, reschedule] of [
      ["polls", reschedulePolls],
      ["recruits", rescheduleRecruits],
      ["timers", rescheduleTimers],
    ] as const) {
      try {
        reschedule(client, store);
      } catch (error) {
        logger.error(`reschedule ${name} failed`, error);
      }
    }
    // Automatic posting is opt-in. Manual /ops run and draft approval
    // remain available either way (explicit admin actions).
    if (config.opsSchedulerEnabled) {
      try {
        scheduler.start();
      } catch (error) {
        logger.error("scheduler start failed", error);
      }
    } else {
      logger.warn(
        "OPS_SCHEDULER_ENABLED is not set: the operations scheduler will not run automatically.",
      );
    }
  });

  client.on("interactionCreate", async (interaction) => {
    if (!interaction.isChatInputCommand()) return;
    const execLog = {
      commandName: interaction.commandName,
      route: "slash" as const,
      guildId: interaction.guildId,
      channelId: interaction.channelId,
      userId: interaction.user.id,
    };
    try {
      await handleChatInputCommand(interaction, client, store, scheduler);
      logCommandExec(execLog);
    } catch (error) {
      logCommandExec({ ...execLog, error });
      logger.error("interaction failed", error);
      const embed = buildEmbed(
        "⚠️ 処理に失敗しました",
        "処理に失敗しました。",
        EMBED_COLOR_ERROR,
      );
      if (interaction.replied || interaction.deferred) {
        await interaction
          .followUp({ embeds: [embed], ephemeral: true })
          .catch(() => undefined);
      } else {
        await interaction
          .reply({ embeds: [embed], ephemeral: true })
          .catch(() => undefined);
      }
    }
  });

  registerEvents(client, store);

  client.on("error", (error) => logger.error("client error", error));
  client.on("shardError", (error, shardId) =>
    logger.error(`shard ${shardId} error`, error),
  );
  process.on("unhandledRejection", (reason) =>
    logger.error("unhandled rejection", reason),
  );
  process.on("uncaughtException", (error) =>
    logger.error("uncaught exception", error),
  );

  let shuttingDown = false;
  const shutdown = (signal: string): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`Received ${signal}; shutting down.`);
    stopWatchdog();
    scheduler.stop();
    void client
      .destroy()
      .catch(() => undefined)
      .finally(() => {
        try {
          store.close();
        } finally {
          process.exit(0);
        }
      });
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  client.login(config.discordToken).catch((error: unknown) => {
    logger.error("login failed", error);
    store.close();
    process.exit(1);
  });
}

main();
