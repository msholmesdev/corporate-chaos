// At a table that hasn't started: who is here, whose representatives each boss takes, and the host's settings.

import {
  Badge,
  Button,
  Card,
  Container,
  Group,
  NumberInput,
  SimpleGrid,
  Stack,
  Text,
  Title,
  Tooltip,
} from "@mantine/core";
import { IconDoorExit, IconPlayerPlay } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { kinds, limits, startProblem } from "../domain/domain.ts";
import type { Game } from "../module_bindings/types.ts";
import type { Intents } from "../net/useIntents.ts";
import { EmployeeCard } from "../table/EmployeeCard.tsx";
import type { Boss } from "../table/model.ts";
import { RepToken } from "../table/RepToken.tsx";
import { kind } from "../domain/domain.ts";

export function LobbyRoom({
  game,
  bosses,
  intents,
  friends,
}: {
  game: Game;
  bosses: readonly Boss[];
  intents: Intents;
  /** The Friends button, whose drawer invites a friend to this table. */
  friends: ReactNode;
}) {
  const { winTargetMin, winTargetMax, maxBosses } = limits();
  const mine = bosses.find((boss) => boss.me);
  const hosting = mine !== undefined && mine.id === game.host.toHexString();
  const problem = startProblem(bosses.map((boss) => boss.kind));

  return (
    <Container size="md" py="lg">
      <Stack gap="md">
        <Group justify="space-between">
          <Title order={2}>{game.name}</Title>
          <Group gap="sm">
            {friends}
            <Button variant="default" leftSection={<IconDoorExit size={16} />} onClick={() => void intents.leaveGame()}>
              {hosting ? "Close the table" : "Leave"}
            </Button>
          </Group>
        </Group>

        <Group align="stretch" wrap="nowrap" gap="md">
          <Card withBorder padding="md" w={280}>
            <Title order={4} mb="xs">
              Bosses · {bosses.length}/{maxBosses}
            </Title>
            <Stack gap={8}>
              {bosses.map((boss) => (
                <Group key={boss.id} gap="xs" wrap="nowrap">
                  {boss.kind === undefined ? (
                    <Text size="xs" c="dimmed" w={30} ta="center">
                      …
                    </Text>
                  ) : (
                    <RepToken kind={kind(boss.kind)} owner={{ name: boss.name, color: boss.color }} size={30} />
                  )}
                  <Text truncate flex={1} fw={boss.me ? 700 : 400}>
                    {boss.name}
                  </Text>
                  {boss.id === game.host.toHexString() && (
                    <Badge size="xs" variant="light">
                      Host
                    </Badge>
                  )}
                </Group>
              ))}
            </Stack>

            <Stack gap="xs" mt="lg">
              {hosting ? (
                <NumberInput
                  label="Representatives under yours to win"
                  description={`${winTargetMin} is a short game, ${winTargetMax} a long one`}
                  min={winTargetMin}
                  max={winTargetMax}
                  clampBehavior="strict"
                  allowDecimal={false}
                  value={game.winTarget}
                  onChange={(value) => {
                    if (typeof value === "number" && value !== game.winTarget) void intents.setWinTarget(value);
                  }}
                />
              ) : (
                <Text size="sm">Win by leading a guild with {game.winTarget} representatives under yours.</Text>
              )}
              {hosting ? (
                <Tooltip label={problem} disabled={problem === undefined} withArrow>
                  <Button
                    leftSection={<IconPlayerPlay size={16} />}
                    disabled={problem !== undefined}
                    onClick={() => void intents.startGame()}
                  >
                    Start the game
                  </Button>
                </Tooltip>
              ) : (
                <Text size="sm" c="dimmed">
                  {problem ?? "Waiting for the host to start."}
                </Text>
              )}
            </Stack>
          </Card>

          <Card withBorder padding="md" flex={1}>
            <Title order={4}>Pick your representatives</Title>
            <Text size="sm" c="dimmed" mb="sm">
              Two of each kind start at the top of their own guild. Get one of yours to lead a guild with{" "}
              {game.winTarget} others under it.
            </Text>
            <SimpleGrid cols={5} spacing="sm" verticalSpacing="md">
              {kinds().map((of) => {
                const taker = bosses.find((boss) => boss.kind === of.code);
                const taken = taker !== undefined && !taker.me;
                return (
                  <Stack key={of.code} gap={4} align="center">
                    <EmployeeCard
                      kind={of}
                      width={100}
                      glow={taker?.me === true}
                      dim={taken}
                      hint={
                        taken
                          ? `${taker.name} picked these.`
                          : taker
                            ? "Your pick: its two representatives are yours."
                            : "Click to pick: its two representatives become yours."
                      }
                      onClick={taken ? undefined : () => void intents.pickRepresentatives(of.code)}
                    />
                    <Text size="xs" c={taker ? taker.color : "dimmed"} truncate maw={100}>
                      {taker ? taker.name : "Free"}
                    </Text>
                  </Stack>
                );
              })}
            </SimpleGrid>
          </Card>
        </Group>
      </Stack>
    </Container>
  );
}
