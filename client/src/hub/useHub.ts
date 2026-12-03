// A connection to the Clanker hub of its own, beside the game's, with the same token: the four views it
// shows a player (me, my_friends, my_requests, my_invites) kept as React state, the reducers as actions, and
// this game's presence told to the hub whenever the table this player sits at changes. The game plays on
// without it: a hub that can't be reached only empties the Friends drawer.

import { notifications } from "@mantine/notifications";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Identity } from "spacetimedb";
import { DbConnection } from "../hub_bindings/index.ts";
import type { FriendView, InviteView, Player, RequestView } from "../hub_bindings/types.ts";
import { PALETTE } from "../theme.ts";
import { type FriendRow, GAME, HUB_DATABASE, type InviteRow } from "./hub.ts";

export interface RequestRow {
  id: bigint;
  name: string;
  code: string;
  incoming: boolean;
}

export interface Hub {
  status: "connecting" | "open" | "closed";
  /** Why the hub is closed, in a few words. */
  why?: string;
  me?: { name: string; code: string };
  friends: FriendRow[];
  requests: RequestRow[];
  invites: InviteRow[];
  /** Each sends one reducer call; true if the hub took it. A refusal has already been shown. */
  setName(name: string): Promise<boolean>;
  askFriend(code: string): Promise<boolean>;
  acceptFriend(id: bigint): Promise<boolean>;
  declineFriend(id: bigint): Promise<boolean>;
  removeFriend(friend: string): Promise<boolean>;
  invite(friend: string, table: bigint): Promise<boolean>;
  acceptInvite(id: bigint): Promise<boolean>;
  declineInvite(id: bigint): Promise<boolean>;
}

interface Rows {
  me?: Player;
  friends: FriendView[];
  requests: RequestView[];
  invites: InviteView[];
}

function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function refused(error: unknown): false {
  const message = error instanceof Error ? error.message : String(error);
  notifications.show({ color: PALETTE.problem, title: "The hub said no", message: capital(message), autoClose: 3000 });
  return false;
}

const millis = (timestamp: { microsSinceUnixEpoch: bigint }) => Number(timestamp.microsSinceUnixEpoch / 1000n);

/** The hub on `uri`, as the player of `token`, who sits at `table` of `database` (or at none). */
export function useHub(
  uri: string,
  database: string,
  token: string,
  freshToken: () => string | undefined,
  table: bigint | undefined,
): Hub {
  const [status, setStatus] = useState<Hub["status"]>("connecting");
  const [why, setWhy] = useState<string>();
  const [rows, setRows] = useState<Rows>({ friends: [], requests: [], invites: [] });
  const connection = useRef<DbConnection | undefined>(undefined);
  const identities = useRef(new Map<string, Identity>());
  const fresh = useRef(freshToken);
  fresh.current = freshToken;

  useEffect(() => {
    let live = true;
    const refresh = (conn: DbConnection) => {
      if (!live) return;
      const friends = [...conn.db.myFriends.iter()];
      identities.current = new Map(friends.map((friend) => [friend.identity.toHexString(), friend.identity]));
      setRows({
        me: [...conn.db.me.iter()][0],
        friends,
        requests: [...conn.db.myRequests.iter()],
        invites: [...conn.db.myInvites.iter()],
      });
    };
    const conn = DbConnection.builder()
      .withUri(uri)
      .withDatabaseName(HUB_DATABASE)
      .withToken(token)
      .withTokenProvider(async () => {
        const next = fresh.current();
        if (next === undefined) throw new Error("signed out");
        return next;
      })
      .withAutomaticReconnect()
      .onConnect((conn) => {
        conn
          .subscriptionBuilder()
          .onApplied(() => {
            if (!live) return;
            setStatus("open");
            setWhy(undefined);
            refresh(conn);
          })
          .onError((ctx) => {
            if (live) setWhy(String(ctx.event?.message ?? "the hub refused the subscription"));
          })
          .subscribe([
            "SELECT * FROM me",
            "SELECT * FROM my_friends",
            "SELECT * FROM my_requests",
            "SELECT * FROM my_invites",
          ]);
      })
      .onAutomaticReconnect(() => {
        if (live) setStatus("open");
      })
      .onDisconnect(() => {
        if (live) setStatus("connecting");
      })
      .onConnectError((_ctx, error) => {
        if (!live) return;
        setStatus("closed");
        setWhy(error.message);
      })
      .build();
    for (const view of [conn.db.me, conn.db.myFriends, conn.db.myRequests, conn.db.myInvites]) {
      view.onInsert(() => refresh(conn));
      view.onDelete(() => refresh(conn));
    }
    connection.current = conn;
    return () => {
      live = false;
      connection.current = undefined;
      conn.disconnect();
    };
    // A new token of the same player is given by freshToken on a reconnect; only a new server opens anew,
    // and Root remounts the whole game for another player.
  }, [uri]);

  // Tells the hub where this player is whenever that changes, and when the hub opens.
  useEffect(() => {
    const conn = connection.current;
    if (status !== "open" || !conn) return;
    conn.reducers.setPresence({ game: GAME, database, matchId: table, build: "" }).catch(() => undefined);
  }, [status, database, table]);

  return useMemo(() => {
    const send = (call: (conn: DbConnection) => Promise<void>): Promise<boolean> => {
      const conn = connection.current;
      if (!conn || status !== "open") return Promise.resolve(refused("the hub can't be reached"));
      return call(conn).then(() => true, refused);
    };
    const identity = (id: string) => {
      const found = identities.current.get(id);
      if (!found) throw new Error("they are not your friend");
      return found;
    };
    return {
      status,
      ...(why === undefined ? {} : { why }),
      ...(rows.me ? { me: { name: rows.me.name, code: rows.me.code } } : {}),
      friends: rows.friends.map((friend) => ({
        id: friend.identity.toHexString(),
        name: friend.name,
        code: friend.code,
        online: friend.online,
        game: friend.game,
        database: friend.database,
        matchId: friend.matchId,
      })),
      requests: rows.requests.map((request) => ({
        id: request.id,
        name: request.name,
        code: request.code,
        incoming: request.incoming,
      })),
      invites: rows.invites.map((invite) => ({
        id: invite.id,
        name: invite.name,
        game: invite.game,
        database: invite.database,
        matchId: invite.matchId,
        made: millis(invite.made),
      })),
      setName: (name) => send((conn) => conn.reducers.setName({ name })),
      askFriend: (code) => send((conn) => conn.reducers.askFriend({ code })),
      acceptFriend: (id) => send((conn) => conn.reducers.acceptFriend({ id })),
      declineFriend: (id) => send((conn) => conn.reducers.declineFriend({ id })),
      removeFriend: (friend) => send((conn) => conn.reducers.removeFriend({ friend: identity(friend) })),
      invite: (friend, table) =>
        send((conn) =>
          conn.reducers.inviteFriend({ friend: identity(friend), game: GAME, database, matchId: table, build: "" }),
        ),
      acceptInvite: (id) => send((conn) => conn.reducers.acceptInvite({ id })),
      declineInvite: (id) => send((conn) => conn.reducers.declineInvite({ id })),
    };
  }, [status, why, rows, database]);
}
