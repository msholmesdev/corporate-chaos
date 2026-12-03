// The guild board: ten guilds, each a stack of representatives from its leader down, and under each how far
// its leader's boss is from winning.

import { Stack, Text, Tooltip } from "@mantine/core";
import { motion } from "motion/react";
import type { CSSProperties } from "react";
import { kindColor } from "../art/art.ts";
import { kind, kinds } from "../domain/domain.ts";
import type { Guild } from "./model.ts";
import { ownerOf, place, type Boss } from "./model.ts";
import { RepToken } from "./RepToken.tsx";
import classes from "./table.module.css";

export interface GuildBoardProps {
  guilds: readonly Guild[];
  bosses: readonly Boss[];
  winTarget: number;
  /** Set while a representative is being picked, with what a click on one does. */
  onRep?: { hint: string; pick: (rep: bigint) => void } | undefined;
  /** Set while a guild is being picked, with what a click on one does. */
  onGuild?: { hint: string; pick: (guild: number) => void } | undefined;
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
  const of = kinds()[guild.code];
  const name = of?.name ?? "";
  const accent = kindColor(of?.key ?? "");
  const className = [classes.guild, onGuild && classes.guildPick, picked && classes.guildPicked]
    .filter(Boolean)
    .join(" ");
  const column = (
    <div
      className={className}
      style={{ "--accent": accent } as CSSProperties}
      role={onGuild ? "button" : undefined}
      aria-label={`${name} guild`}
      onClick={onGuild && (() => onGuild.pick(guild.code))}
    >
      <GuildName guild={guild} name={name} winTarget={winTarget} />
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
              place={place(index, guild.reps.length, name)}
              hint={onRep?.hint}
              onClick={onRep && (() => onRep.pick(rep.id))}
            />
          </motion.div>
        ))}
      </div>
      <Progress guild={guild} winTarget={winTarget} />
    </div>
  );
  if (!onGuild) return column;
  return (
    <Tooltip label={`${name} guild: ${onGuild.hint}`} withArrow openDelay={150} position="top">
      {column}
    </Tooltip>
  );
}

function GuildName({ guild, name, winTarget }: { guild: Guild; name: string; winTarget: number }) {
  const tip = (
    <Stack gap={2} maw={250}>
      <Text size="sm" fw={800}>
        The {name} guild
      </Text>
      <Text size="xs">
        {guild.reps.length === 0
          ? "No representatives here."
          : guild.leader
            ? `Led by ${guild.leader.name}'s representative, with ${guild.under} under it. ${winTarget} under it wins.`
            : `Led by a representative nobody picked, with ${guild.under} under it. It can't win.`}
      </Text>
      <Text size="xs" c="dimmed">
        The top representative leads. The crown marks it.
      </Text>
    </Stack>
  );
  return (
    <Tooltip label={tip} withArrow multiline openDelay={250}>
      <div className={classes.guildName}>{name}</div>
    </Tooltip>
  );
}

/** How far the leader's boss is from winning with this guild. */
function Progress({ guild, winTarget }: { guild: Guild; winTarget: number }) {
  const label =
    guild.reps.length === 0
      ? "No representatives here"
      : guild.leader
        ? `${guild.leader.name}: ${guild.under} of ${winTarget} under their representative. ${Math.max(0, winTarget - guild.under)} more to win.`
        : `${guild.under} under a representative that is nobody's: it can't win.`;
  const share = guild.leader ? Math.min(1, guild.under / winTarget) : 0;
  return (
    <Tooltip label={label} openDelay={250} withArrow multiline maw={240}>
      <div className={classes.progress}>
        <div className={classes.progressBar}>
          <div style={{ width: `${share * 100}%`, background: guild.leader?.color }} />
        </div>
        <Text className={classes.under} c={guild.leader ? guild.leader.color : "dimmed"}>
          {guild.reps.length === 0 ? "–" : guild.leader ? `${guild.under}/${winTarget}` : guild.under}
        </Text>
      </div>
    </Tooltip>
  );
}
