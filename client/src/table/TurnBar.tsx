// The strip between the board and your desk: whose turn it is, and what yours asks of you right now.

import { Button, Group, Text } from "@mantine/core";
import { IconBriefcase, IconCalculator, IconUserPlus } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { limits } from "../domain/domain.ts";
import type { Intents } from "../net/useIntents.ts";
import classes from "./table.module.css";

export type TurnState =
  /** The game is over: `text` says how it ended. */
  | { is: "over"; text: string }
  | { is: "waiting"; name: string }
  | { is: "choose" }
  | { is: "employ"; left: number }
  /** Management, with nothing in hand. */
  | { is: "manage"; ready: number }
  /** Management, in the middle of pointing: `either` are the two ways of a Gamer or a Karen. */
  | { is: "pointing"; prompt: string; either?: { board: string; other: string } | undefined };

export interface TurnBarProps {
  state: TurnState;
  intents: Intents;
  onCancel: () => void;
  onBoard: () => void;
  onOther: () => void;
  onLeave: () => void;
}

export function TurnBar({ state, intents, onCancel, onBoard, onOther, onLeave }: TurnBarProps) {
  const { hrHires, accountingEmploys } = limits();
  let text: ReactNode;
  let actions: ReactNode = null;
  switch (state.is) {
    case "over":
      text = state.text;
      actions = <Button onClick={onLeave}>Leave the table</Button>;
      break;
    case "waiting":
      text = `${state.name} is taking their turn…`;
      break;
    case "choose":
      text = "Your turn: pick a department.";
      actions = (
        <>
          <Button leftSection={<IconBriefcase size={16} />} onClick={() => void intents.manage()}>
            Management
          </Button>
          <Button leftSection={<IconUserPlus size={16} />} onClick={() => void intents.hire()}>
            H.R.: hire {hrHires}
          </Button>
          <Button leftSection={<IconCalculator size={16} />} onClick={() => void intents.account()}>
            Accounting: employ {accountingEmploys}
          </Button>
        </>
      );
      break;
    case "employ":
      text = `Employ ${state.left === 1 ? "1 employee" : `up to ${state.left} employees`}: pick from your resume.`;
      actions = (
        <Button variant="default" onClick={() => void intents.stopEmploying()}>
          Employ nobody more
        </Button>
      );
      break;
    case "manage":
      text =
        state.ready === 0
          ? "Everyone has worked. End your turn."
          : `Management: click an employee in your company to put them to work. ${state.ready} ready.`;
      actions = (
        <Button variant={state.ready === 0 ? "filled" : "default"} onClick={() => void intents.endTurn()}>
          End turn
        </Button>
      );
      break;
    case "pointing":
      text = state.prompt;
      actions = (
        <>
          {state.either && (
            <>
              <Button onClick={onBoard}>{state.either.board}</Button>
              <Button onClick={onOther}>{state.either.other}</Button>
            </>
          )}
          <Button variant="default" onClick={onCancel}>
            Cancel
          </Button>
        </>
      );
      break;
  }
  return (
    <Group className={classes.panel} justify="space-between" wrap="nowrap" mih={54}>
      <Text fw={600} size="sm" flex={1} miw={0}>
        {text}
      </Text>
      <Group gap={8} wrap="nowrap">
        {actions}
      </Group>
    </Group>
  );
}
