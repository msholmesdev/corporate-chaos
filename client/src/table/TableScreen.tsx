// A game on the table: the board, the bosses, the log and your desk. It reads the game's rows, keeps what
// you are pointing at (selection.ts), and sends intents. What a click does is the module's to decide.

import { Badge, Button, Group, Popover, Stack, Text, Title, Tooltip } from "@mantine/core";
import { IconBuildingSkyscraper, IconDoorExit, IconTrophy } from "@tabler/icons-react";
import { useEffect, useMemo, useState } from "react";
import { useTable } from "spacetimedb/react";
import { kind, kinds } from "../domain/domain.ts";
import { tables } from "../module_bindings/index.ts";
import type { Game } from "../module_bindings/types.ts";
import type { Intents } from "../net/useIntents.ts";
import { PALETTE } from "../theme.ts";
import { BossList } from "./BossList.tsx";
import { Desk, type DeskCard } from "./Desk.tsx";
import { Pile } from "./EmployeeCard.tsx";
import { GuildBoard } from "./GuildBoard.tsx";
import { MemoLog } from "./MemoLog.tsx";
import { bosses as seatBosses, guilds as boardGuilds, sorted, type SeatRow } from "./model.ts";
import {
  IDLE,
  begin,
  chooseBoard,
  chooseOther,
  clickBoss,
  clickCompany,
  clickGuild,
  clickNewcomer,
  clickRep,
  clickResume,
  prompt,
  type Outcome,
  type Selection,
} from "./selection.ts";
import classes from "./table.module.css";
import { TurnBar, type TurnState } from "./TurnBar.tsx";

export interface TableScreenProps {
  game: Game;
  seats: readonly SeatRow[];
  players: ReadonlyMap<string, { name: string | undefined; online: boolean }>;
  me: string | undefined;
  intents: Intents;
  reconnecting: boolean;
}

export function TableScreen({ game, seats, players, me, intents, reconnecting }: TableScreenProps) {
  const gameId = game.id;
  const [reps] = useTable(tables.rep.where((row) => row.gameId.eq(gameId)));
  const [company] = useTable(tables.company.where((row) => row.gameId.eq(gameId)));
  const [memos] = useTable(tables.memo.where((row) => row.gameId.eq(gameId)));
  const [hand] = useTable(tables.myResume);

  const bosses = useMemo(() => seatBosses(seats, company, players, me), [seats, company, players, me]);
  const guilds = useMemo(() => boardGuilds(reps, bosses, kinds().length), [reps, bosses]);
  const log = useMemo(() => [...memos].sort((a, b) => (a.id < b.id ? -1 : 1)), [memos]);
  const resume = useMemo(() => sorted(hand.filter((card) => card.gameId === gameId)), [hand, gameId]);

  const mine = bosses.find((boss) => boss.me);
  const playing = game.phase.tag === "Playing";
  const myTurn = playing && mine !== undefined && mine.chair === game.turn;
  const employing = myTurn && game.employsLeft > 0;
  const managing = myTurn && game.step.tag === "Manage" && !employing;

  // Pointing is over whenever the turn moves on, whoever moved it.
  const [selection, setSelection] = useState<Selection>(IDLE);
  const moment = `${game.phase.tag}/${game.turn}/${game.step.tag}/${game.employsLeft}`;
  useEffect(() => setSelection(IDLE), [moment]);

  const settle = (outcome: Outcome) => {
    if ("send" in outcome) {
      setSelection(IDLE);
      void intents.work(outcome.send);
    } else {
      setSelection(outcome.next);
    }
  };
  const inHand = selection.stage === "idle" ? undefined : "worker" in selection ? selection.worker : selection.intern;
  const serving = selection.stage !== "idle" && "intern" in selection ? selection.intern : undefined;

  const myCompany: DeskCard[] = (mine?.company ?? []).map((card) => {
    const held = card.id === inHand || card.id === serving;
    const free = managing && card.ready && selection.stage === "idle";
    const coffee = selection.stage === "coffee" && card.fresh;
    const dim = myTurn && game.step.tag === "Manage" && !card.ready && !held && !coffee;
    return {
      id: card.id,
      kind: card.kind,
      glow: free || held || coffee,
      dim,
      badge: card.fresh ? "new" : undefined,
      hint: free
        ? `Click to put them to work: ${kind(card.kind).ability}.`
        : held
          ? "Click to put them back."
          : coffee
            ? "Click to bring them coffee: they work now."
            : dim
              ? card.fresh
                ? "Joined this turn: works at your next Management, or now with an Intern's coffee."
                : "Worked this turn: works at your next Management."
              : undefined,
      onClick: free
        ? () => settle(begin(kind(card.kind).key, { worker: card.id, intern: undefined }))
        : held
          ? () => setSelection(IDLE)
          : coffee
            ? () => settle(clickNewcomer(selection, { id: card.id, key: kind(card.kind).key, fresh: card.fresh }))
            : undefined,
    };
  });

  const myResume: DeskCard[] = resume.map((card) => {
    const pick = employing
      ? () => void intents.employ(card.id)
      : selection.stage === "give"
        ? () => settle(clickResume(selection, card.id))
        : undefined;
    return {
      id: card.id,
      kind: card.kind,
      glow: pick !== undefined || card.id === inHand,
      dim: false,
      badge: card.fresh ? "new" : undefined,
      hint: employing
        ? "Click to employ them into your company."
        : selection.stage === "give"
          ? "Click to give them away in the trade."
          : card.fresh
            ? "New to your resume this turn."
            : undefined,
      onClick: pick,
    };
  });

  let turn: TurnState;
  if (!playing) {
    const winner = bosses.find((boss) => boss.chair === game.winner);
    turn = {
      is: "over",
      text: winner ? (winner.me ? "You win! The guild is yours." : `${winner.name} wins.`) : "The game is over.",
    };
  } else if (!myTurn) {
    turn = { is: "waiting", name: bosses.find((boss) => boss.chair === game.turn)?.name ?? "A boss" };
  } else if (employing) {
    turn = { is: "employ", left: game.employsLeft };
  } else if (game.step.tag === "Choose") {
    turn = { is: "choose" };
  } else if (selection.stage === "idle") {
    turn = { is: "manage", ready: myCompany.filter((card) => card.glow).length };
  } else {
    turn = {
      is: "pointing",
      prompt: prompt(selection) ?? "",
      either:
        selection.stage === "either"
          ? selection.key === "gamer"
            ? { board: "Level up", other: "Hire 1" }
            : { board: "Demote", other: "Employ 1" }
          : undefined,
    };
  }

  return (
    <div className={classes.screen}>
      <Group className={`${classes.panel} ${classes.header}`} justify="space-between" wrap="nowrap">
        <Group gap="xs" wrap="nowrap">
          <IconBuildingSkyscraper size={22} />
          <Title order={4}>Corporate Chaos</Title>
          <Text c="dimmed" size="sm" truncate>
            {game.name}
          </Text>
          {reconnecting && <Badge color={PALETTE.problem}>Reconnecting…</Badge>}
        </Group>
        <Group gap="lg" wrap="nowrap">
          <Tooltip
            label="The unemployed: the deck, face down. H.R. and some works hire from it into a resume."
            withArrow
            multiline
            maw={260}
          >
            <Group gap={6} wrap="nowrap" style={{ cursor: "help" }}>
              <Pile count={game.unemployed} width={14} />
              <Text size="sm">unemployed</Text>
            </Group>
          </Tooltip>
          <Tooltip
            label={`You win when one of your representatives leads a guild, at its top, with ${game.winTarget} representatives under it.`}
            withArrow
            multiline
            maw={280}
          >
            <Group gap={4} wrap="nowrap" style={{ cursor: "help" }}>
              <IconTrophy size={16} />
              <Text size="sm">Lead a guild with {game.winTarget} under you</Text>
            </Group>
          </Tooltip>
          <LeaveButton playing={playing} onLeave={() => void intents.leaveGame()} />
        </Group>
      </Group>

      <div className={classes.main}>
        <GuildBoard
          guilds={guilds}
          bosses={bosses}
          winTarget={game.winTarget}
          onRep={
            selection.stage === "rep"
              ? {
                  hint: `Click to move it ${selection.direction} 1.`,
                  pick: (rep) => settle(clickRep(selection, rep)),
                }
              : undefined
          }
          onGuild={
            selection.stage === "from" || selection.stage === "to"
              ? {
                  hint:
                    selection.stage === "from"
                      ? "click to pick up its lowest representative."
                      : "click to set them down at the bottom. The first guild again takes it back.",
                  pick: (guild) => settle(clickGuild(selection, guild)),
                }
              : undefined
          }
          picked={selection.stage === "to" ? selection.from : undefined}
        />
        <TurnBar
          state={turn}
          intents={intents}
          onCancel={() => setSelection(IDLE)}
          onBoard={() => setSelection(chooseBoard(selection))}
          onOther={() => settle(chooseOther(selection))}
          onLeave={() => void intents.leaveGame()}
        />
        <Desk company={myCompany} resume={myResume} />
      </div>

      <div className={classes.side}>
        <div className={`${classes.panel} ${classes.scroll}`}>
          <BossList
            bosses={bosses}
            turn={playing ? game.turn : undefined}
            onBoss={
              selection.stage === "boss"
                ? {
                    hint:
                      selection.give === undefined
                        ? "Click to rob this boss: 1 at random from their resume."
                        : "Click to trade with this boss: yours for 2 at random from their resume.",
                    pick: (chair) => settle(clickBoss(selection, chair)),
                  }
                : undefined
            }
            onEmployee={
              selection.stage === "plunder"
                ? {
                    hint: "Click to steal them into your resume.",
                    pick: (card) => settle(clickCompany(selection, card)),
                  }
                : undefined
            }
          />
        </div>
        <MemoLog memos={log} />
      </div>
    </div>
  );
}

/** Leaving a game in play ends it for everyone, so it asks first. */
function LeaveButton({ playing, onLeave }: { playing: boolean; onLeave: () => void }) {
  const [asking, setAsking] = useState(false);
  const button = (
    <Button
      size="compact-sm"
      variant="default"
      leftSection={<IconDoorExit size={14} />}
      onClick={playing ? () => setAsking((open) => !open) : onLeave}
    >
      Leave
    </Button>
  );
  if (!playing) return button;
  return (
    <Popover opened={asking} onChange={setAsking} position="bottom-end" withArrow>
      <Popover.Target>{button}</Popover.Target>
      <Popover.Dropdown>
        <Stack gap="xs">
          <Text size="sm">Walking out ends the game for everyone.</Text>
          <Button size="compact-sm" color={PALETTE.problem} onClick={onLeave}>
            Walk out
          </Button>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
