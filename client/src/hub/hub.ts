// The Clanker hub's rows arranged for the screen: where each friend is, and which invites this game can take.
// The hub is the Clanker engine's module `clanker-hub` (`crates/net/hub`), every Clanker game's players' one
// database: names, friend codes, friends, who is online in which game and match, and invites to a match.

/** What the game tells the hub of itself, and what an invite to it names. */
export const GAME = "Corporate Chaos";
/** The hub's database, on the game's own server. */
export const HUB_DATABASE = "clanker-hub";

/** A friend as the hub's `my_friends` view gives one, with only what the screen reads. */
export interface FriendRow {
  id: string;
  name: string;
  code: string;
  online: boolean;
  game: string;
  database: string;
  matchId: bigint | undefined;
}

export interface FriendLine {
  id: string;
  name: string;
  online: boolean;
  /** Where they are, in a few words. */
  where: string;
  /** Whether they are at the table `myTable` names. */
  withMe: boolean;
  /** Whether they can be invited to the table `myTable` names. */
  invitable: boolean;
}

/** The friends, online first and then by name, each with where they are. `myTable` is the table this player
 * sits at while it is still in its lobby. */
export function friendLines(
  friends: readonly FriendRow[],
  database: string,
  myTable: bigint | undefined,
): FriendLine[] {
  return friends
    .map((friend) => {
      const here = friend.game === GAME && friend.database === database;
      const withMe = here && myTable !== undefined && friend.matchId === myTable;
      let where = "Offline";
      if (friend.online && withMe) where = "At your table";
      else if (friend.online && here) where = friend.matchId === undefined ? "In Corporate Chaos" : "At a table";
      else if (friend.online && friend.game !== "") where = `Playing ${friend.game}`;
      else if (friend.online) where = "Online";
      return {
        id: friend.id,
        name: friend.name === "" ? `Friend ${friend.code}` : friend.name,
        online: friend.online,
        where,
        withMe,
        invitable: friend.online && myTable !== undefined && !withMe,
      };
    })
    .sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
}

/** An invite as the hub's `my_invites` view gives one. */
export interface InviteRow {
  id: bigint;
  name: string;
  game: string;
  database: string;
  matchId: bigint;
  made: number;
}

export interface InviteLine {
  id: bigint;
  /** Who sent it, and to what. */
  text: string;
  /** The table to join, when the invite is to this game's database; else it is joined from its own game. */
  table: bigint | undefined;
}

/** The invites, newest first. */
export function inviteLines(invites: readonly InviteRow[], database: string): InviteLine[] {
  return [...invites]
    .sort((a, b) => b.made - a.made)
    .map((invite) => {
      const from = invite.name === "" ? "A friend" : invite.name;
      const here = invite.game === GAME && invite.database === database;
      return here
        ? { id: invite.id, text: `${from} invites you to their table`, table: invite.matchId }
        : { id: invite.id, text: `${from} invites you to ${invite.game}: open it from the launcher`, table: undefined };
    });
}

/** A friend code as the player may type it: eight letters and digits, a dash or a space anywhere. The hub reads
 * it again; this only says when the button is worth pressing. */
export function looksLikeCode(typed: string): boolean {
  return /^[A-Za-z0-9]{8}$/.test(typed.replace(/[\s-]/g, ""));
}
