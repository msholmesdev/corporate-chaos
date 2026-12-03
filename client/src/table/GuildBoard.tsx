// The guild board: ten guilds, each a stack of representatives from its leader down, and under each how far
// its leader's boss is from winning.

import { Text, Tooltip } from "@mantine/core";
import { motion } from "motion/react";
import { kind, kinds } from "../domain/domain.ts";
import type { Guild } from "./model.ts";
import { ownerOf, type Boss } from "./model.ts";
import { RepToken } from "./RepToken.tsx";
import classes from "./table.module.css";

export interface GuildBoardProps {
  guilds: readonly Guild[];
  bosses: readonly Boss[];
  winTarget: number;
  /** Set while a representative is being picked. */
  onRep?: ((rep: bigint) => void) | undefined;
  /** Set while a guild is being picked. */
  onGuild?: ((guild: number) => void) | undefined;
  /** The guild already picked to drive from. */
  picked?: number | undefined;
}

export function GuildBoard({ guilds, bosses, winTarget, onRep, onGuild, picked }: GuildBoardProps) {
  return (
    <div className={`${classes.panel} ${classes.board}`}>
      {guilds.map((guild) => (
        <GuildColumn
          key={guild.code}
          guild={guild}
          bosses={bosses}
          winTarget={winTarget}
          onRep={onRep}
          onGuild={onGuild}
          picked={picked === guild.code}
        />
      ))}
    </div>
  );
}

function GuildColumn(props: {
  guild: Guild;
  bosses: readonly Boss[];
  winTarget: number;
  onRep: GuildBoardProps["onRep"];
  onGuild: GuildBoardProps["onGuild"];
  picked: boolean;
}) {
  const { guild, bosses, winTarget, onRep, onGuild, picked } = props;
  const name = kinds()[guild.code]?.name ?? "";
  const className = [classes.guild, onGuild && classes.guildPick, picked && classes.guildPicked]
    .filter(Boolean)
    .join(" ");
  return (
    <div
      className={className}
      role={onGuild ? "button" : undefined}
      aria-label={`${name} guild`}
      onClick={onGuild && (() => onGuild(guild.code))}
    >
      <div className={classes.guildName}>{name}</div>
      <div className={classes.stack}>
        {guild.reps.map((rep, index) => (
          <motion.div
            key={String(rep.id)}
            layout
            layoutId={`rep-${rep.id}`}
            className={classes.slot}
            style={{ zIndex: guild.reps.length - index }}
            transition={{ type: "spring", stiffness: 500, damping: 40 }}
          >
            <RepToken
              kind={kind(rep.kind)}
              owner={ownerOf(rep.kind, bosses)}
              crowned={index === 0}
              onClick={onRep && (() => onRep(rep.id))}
            />
          </motion.div>
        ))}
      </div>
      <Tooltip
        label={
          guild.leader
            ? `${guild.under} under ${guild.leader.name}'s representative: ${winTarget} wins`
            : `${guild.under} under a representative that is nobody's`
        }
        openDelay={350}
        withArrow
      >
        <Text className={classes.under} c={guild.leader ? guild.leader.color : "dimmed"}>
          {guild.reps.length === 0 ? "–" : guild.leader ? `${guild.under}/${winTarget}` : guild.under}
        </Text>
      </Tooltip>
    </div>
  );
}
