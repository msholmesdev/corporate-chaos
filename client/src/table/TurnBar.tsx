// The strip between the board and your desk: whose turn it is, and what yours asks of you right now.

import { Button, Group, Text, Tooltip } from "@mantine/core";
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
          <Tip label="Every employee in your company may work once, in any order, until you end the turn.">
            <Button leftSection={<IconBriefcase size={16} />} onClick={() => void intents.manage()}>
              Management
            </Button>
          </Tip>
          <Tip label={`Hire ${hrHires} from the unemployed into your resume.`}>
            <Button leftSection={<IconUserPlus size={16} />} onClick={() => void intents.hire()}>
              H.R.: hire {hrHires}
            </Button>
          </Tip>
          <Tip
            label={`Employ up to ${accountingEmploys} from your resume into your company. They work from your next Management.`}
          >
            <Button leftSection={<IconCalculator size={16} />} onClick={() => void intents.account()}>
              Accounting: employ {accountingEmploys}
            </Button>
          </Tip>
        </>
      );
      break;
    case "employ":
      text = `Employ ${state.left === 1 ? "1 employee" : `up to ${state.left} employees`}: pick from your resume.`;
      actions = (
        <Tip label="Keep the rest of your resume: the employing ends here.">
          <Button variant="default" onClick={() => void intents.stopEmploying()}>
            Employ nobody more
          </Button>
        </Tip>
      );
      break;
    case "manage":
      text =
        state.ready === 0
          ? "Everyone has worked. End your turn."
          : `Management: click an employee in your company to put them to work. ${state.ready} ready.`;
      actions = (
        <Tip label="The next boss takes their turn. Whoever hasn't worked waits for your next Management.">
          <Button variant={state.ready === 0 ? "filled" : "default"} onClick={() => void intents.endTurn()}>
            End turn
          </Button>
        </Tip>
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
          <Tip label="Put the employee back: they haven't worked yet.">
            <Button variant="default" onClick={onCancel}>
              Cancel
            </Button>
          </Tip>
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

function Tip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip label={label} withArrow multiline maw={260} openDelay={300}>
      {children}
    </Tooltip>
  );
}
