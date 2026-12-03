// Which screen: connecting, then your name, then the tables to join, then the table you sit at, first as its
// lobby and then as the game. The rows say where you are; nothing is routed.

import { Badge, Container, Group, Stack, Title } from "@mantine/core";
import { IconBuildingSkyscraper } from "@tabler/icons-react";
import { useMemo } from "react";
import { useSpacetimeDB, useTable } from "spacetimedb/react";
import { limits } from "./domain/domain.ts";
import { LobbyRoom } from "./lobby/LobbyRoom.tsx";
import { countSeats, offices } from "./lobby/lobby.ts";
import { Offices } from "./lobby/Offices.tsx";
import { tables } from "./module_bindings/index.ts";
import { DATABASE, URI, forgetIdentity } from "./net/connection.ts";
import { useIntents } from "./net/useIntents.ts";
import { NameForm } from "./roster/NameForm.tsx";
import { Roster } from "./roster/Roster.tsx";
import { rosterLines } from "./roster/roster.ts";
import { StatusScreen } from "./start/StatusScreen.tsx";
import { bosses as seatBosses } from "./table/model.ts";
import { TableScreen } from "./table/TableScreen.tsx";
import { PALETTE } from "./theme.ts";

export function App() {
  const { isActive, identity, connectionError } = useSpacetimeDB();
  const [players, playersReady] = useTable(tables.player);
  const [games, gamesReady] = useTable(tables.game);
  const [seats, seatsReady] = useTable(tables.seat);
  const intents = useIntents();
  const me = identity?.toHexString();

  const lines = useMemo(
    () =>
      rosterLines(
        players.map((p) => ({ id: p.identity.toHexString(), name: p.name, connections: p.connections })),
        me,
      ),
    [players, me],
  );
  const people = useMemo(
    () => new Map(players.map((p) => [p.identity.toHexString(), { name: p.name, online: p.connections > 0 }])),
    [players],
  );
  const list = useMemo(
    () =>
      offices(
        games.map((game) => ({
          id: game.id,
          name: game.name,
          host: game.host.toHexString(),
          phase: game.phase.tag,
        })),
        countSeats(seats),
        limits().maxBosses,
      ),
    [games, seats],
  );

  const mySeat = seats.find((seat) => seat.identity.toHexString() === me);
  const game = mySeat && games.find((candidate) => candidate.id === mySeat.gameId);
  const tableSeats = useMemo(
    () =>
      seats
        .filter((seat) => seat.gameId === game?.id)
        .map((seat) => ({ id: seat.identity.toHexString(), chair: seat.chair, kind: seat.kind, resume: seat.resume })),
    [seats, game?.id],
  );

  if (!(playersReady && gamesReady && seatsReady)) {
    if (connectionError) {
      return (
        <StatusScreen
          message="Can't reach the office"
          detail={`${DATABASE} at ${URI}: ${connectionError.message}`}
          actions={[
            { label: "Try again", onClick: () => location.reload() },
            { label: "Forget the saved identity and retry", onClick: forgetIdentity },
          ]}
        />
      );
    }
    return <StatusScreen message="Connecting…" loading />;
  }

  if (game && game.phase.tag !== "Lobby") {
    return (
      <TableScreen game={game} seats={tableSeats} players={people} me={me} intents={intents} reconnecting={!isActive} />
    );
  }
  if (game) {
    return <LobbyRoom game={game} bosses={seatBosses(tableSeats, [], people, me)} intents={intents} />;
  }

  const mine = players.find((p) => p.identity.toHexString() === me);
  return (
    <Container size="sm" py="xl">
      <Stack gap="lg">
        <Group justify="space-between">
          <Group gap="sm">
            <IconBuildingSkyscraper size={32} />
            <Title order={1}>Corporate Chaos</Title>
          </Group>
          {!isActive && <Badge color={PALETTE.problem}>Reconnecting…</Badge>}
        </Group>
        {/* Keyed by the stored name, so a rename from another window refills the box. */}
        <NameForm key={mine?.name ?? ""} current={mine?.name} intents={intents} />
        {mine?.name !== undefined && <Offices offices={list} intents={intents} />}
        <Roster lines={lines} />
      </Stack>
    </Container>
  );
}
