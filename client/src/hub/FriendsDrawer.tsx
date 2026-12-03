// The Clanker hub in the game: your name and friend code there, invites, requests, and your friends with where
// they are, each invitable to the table you sit at while it is in its lobby. The same friends as in the Clanker
// launcher and on the games page.

import {
  ActionIcon,
  Badge,
  Button,
  CopyButton,
  Divider,
  Drawer,
  Group,
  Indicator,
  Stack,
  Text,
  TextInput,
  Tooltip,
} from "@mantine/core";
import { IconCheck, IconCopy, IconLogout, IconUserMinus, IconUsers, IconX } from "@tabler/icons-react";
import { useState, type FormEvent } from "react";
import { PALETTE } from "../theme.ts";
import { friendLines, inviteLines, looksLikeCode } from "./hub.ts";
import type { Hub } from "./useHub.ts";

export interface FriendsProps {
  hub: Hub;
  database: string;
  /** The table you sit at while it is in its lobby, which friends can be invited to. */
  lobbyTable: bigint | undefined;
  join: (table: bigint) => Promise<boolean>;
  signOut: () => void;
}

/** The button that opens the drawer, with a count of what waits for an answer. */
export function FriendsButton(props: FriendsProps) {
  const [open, setOpen] = useState(false);
  const waiting = props.hub.invites.length + props.hub.requests.filter((request) => request.incoming).length;
  const online = props.hub.friends.filter((friend) => friend.online).length;
  return (
    <>
      <Indicator label={waiting} size={18} disabled={waiting === 0} color={PALETTE.problem}>
        <Button variant="default" leftSection={<IconUsers size={16} />} onClick={() => setOpen(true)}>
          Friends{online > 0 ? ` · ${online} online` : ""}
        </Button>
      </Indicator>
      <Drawer
        opened={open}
        onClose={() => setOpen(false)}
        position="right"
        size="md"
        title="Friends"
        styles={{ title: { fontWeight: 700, fontSize: "var(--mantine-font-size-xl)" } }}
      >
        <FriendsPanel {...props} />
      </Drawer>
    </>
  );
}

function FriendsPanel({ hub, database, lobbyTable, join, signOut }: FriendsProps) {
  const [name, setName] = useState<string>();
  const [code, setCode] = useState("");
  if (hub.status !== "open") {
    return (
      <Stack>
        <Text c="dimmed">{hub.status === "connecting" ? "Reaching the hub…" : "The hub can't be reached."}</Text>
        {hub.why && (
          <Text size="sm" c="dimmed">
            {hub.why}
          </Text>
        )}
        <SignOut signOut={signOut} />
      </Stack>
    );
  }
  const shownName = name ?? hub.me?.name ?? "";
  const rename = (event: FormEvent) => {
    event.preventDefault();
    void hub.setName(shownName).then((took) => took && setName(undefined));
  };
  const ask = (event: FormEvent) => {
    event.preventDefault();
    void hub.askFriend(code).then((took) => took && setCode(""));
  };
  const invites = inviteLines(hub.invites, database);
  const friends = friendLines(hub.friends, database, lobbyTable);
  return (
    <Stack gap="md">
      <Stack gap={6}>
        <form onSubmit={rename}>
          <Group align="flex-end" wrap="nowrap">
            <TextInput
              flex={1}
              label="Your name in every Clanker game"
              placeholder="A name your friends know"
              maxLength={24}
              value={shownName}
              onChange={(event) => setName(event.currentTarget.value)}
            />
            <Button type="submit" variant="default" disabled={shownName.trim() === "" || shownName === hub.me?.name}>
              Save
            </Button>
          </Group>
        </form>
        <Group gap="xs">
          <Text size="sm" c="dimmed">
            Your friend code
          </Text>
          <Text ff="monospace" fw={700}>
            {hub.me?.code ?? "…"}
          </Text>
          {hub.me && (
            <CopyButton value={hub.me.code}>
              {({ copied, copy }) => (
                <Tooltip label={copied ? "Copied" : "Copy"} withArrow>
                  <ActionIcon variant="subtle" onClick={copy} aria-label="Copy your friend code">
                    {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                  </ActionIcon>
                </Tooltip>
              )}
            </CopyButton>
          )}
        </Group>
      </Stack>

      {invites.length > 0 && (
        <Stack gap="xs">
          <Divider label="Invites" labelPosition="left" />
          {invites.map((invite) => (
            <Group key={String(invite.id)} wrap="nowrap" gap="xs">
              <Text size="sm" flex={1}>
                {invite.text}
              </Text>
              {invite.table !== undefined && (
                <Button
                  size="compact-sm"
                  onClick={() => {
                    const table = invite.table;
                    if (table !== undefined) void join(table).then((joined) => joined && hub.acceptInvite(invite.id));
                  }}
                >
                  Join
                </Button>
              )}
              <ActionIcon variant="subtle" aria-label="Decline" onClick={() => void hub.declineInvite(invite.id)}>
                <IconX size={16} />
              </ActionIcon>
            </Group>
          ))}
        </Stack>
      )}

      <Stack gap="xs">
        <Divider label="Add a friend" labelPosition="left" />
        <form onSubmit={ask}>
          <Group wrap="nowrap">
            <TextInput
              flex={1}
              aria-label="A friend's code"
              placeholder="Their code, as K7QM-3XPA"
              value={code}
              onChange={(event) => setCode(event.currentTarget.value)}
            />
            <Button type="submit" variant="default" disabled={!looksLikeCode(code)}>
              Ask
            </Button>
          </Group>
        </form>
        {hub.requests.map((request) => (
          <Group key={String(request.id)} wrap="nowrap" gap="xs">
            <Text size="sm" flex={1}>
              {request.incoming
                ? `${request.name || request.code} asks to be your friend`
                : `Waiting for ${request.name || request.code} to accept`}
            </Text>
            {request.incoming && (
              <Button size="compact-sm" onClick={() => void hub.acceptFriend(request.id)}>
                Accept
              </Button>
            )}
            <Tooltip label={request.incoming ? "Decline" : "Withdraw"} withArrow>
              <ActionIcon variant="subtle" aria-label="Decline" onClick={() => void hub.declineFriend(request.id)}>
                <IconX size={16} />
              </ActionIcon>
            </Tooltip>
          </Group>
        ))}
      </Stack>

      <Stack gap="xs">
        <Divider label={`Friends · ${friends.length}`} labelPosition="left" />
        {friends.length === 0 && (
          <Text size="sm" c="dimmed">
            Give a friend your code, or ask for theirs.
          </Text>
        )}
        {friends.map((friend) => (
          <Group key={friend.id} wrap="nowrap" gap="xs">
            <Badge size="xs" circle color={friend.online ? PALETTE.online : PALETTE.offline}>
              {" "}
            </Badge>
            <Stack gap={0} flex={1}>
              <Text size="sm" truncate>
                {friend.name}
              </Text>
              <Text size="xs" c="dimmed">
                {friend.where}
              </Text>
            </Stack>
            {friend.invitable && lobbyTable !== undefined && (
              <Button size="compact-sm" variant="light" onClick={() => void hub.invite(friend.id, lobbyTable)}>
                Invite
              </Button>
            )}
            <Tooltip label="Remove" withArrow>
              <ActionIcon
                variant="subtle"
                aria-label={`Remove ${friend.name}`}
                onClick={() => void hub.removeFriend(friend.id)}
              >
                <IconUserMinus size={16} />
              </ActionIcon>
            </Tooltip>
          </Group>
        ))}
      </Stack>

      <SignOut signOut={signOut} />
    </Stack>
  );
}

function SignOut({ signOut }: { signOut: () => void }) {
  return (
    <>
      <Divider />
      <Group justify="space-between">
        <Text size="xs" c="dimmed">
          Signed in with your Clanker account, in every Clanker game.
        </Text>
        <Button
          size="compact-sm"
          variant="subtle"
          color={PALETTE.offline}
          leftSection={<IconLogout size={14} />}
          onClick={signOut}
        >
          Sign out
        </Button>
      </Group>
    </>
  );
}
