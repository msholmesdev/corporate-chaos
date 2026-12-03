// The player's own name. The browser checks it with the module's rule (domain/domain.ts) before it asks, and
// the module checks it again: the button is a convenience, the reducer is the rule.

import { Button, Card, Group, TextInput, Title } from "@mantine/core";
import { useState, type FormEvent } from "react";
import { cleanName, nameMax, nameProblem } from "../domain/domain.ts";
import type { Intents } from "../net/useIntents.ts";

export function NameForm({
  current,
  suggested,
  intents,
}: {
  current: string | undefined;
  /** The player's name in the Clanker hub, offered until they pick one here. */
  suggested?: string | undefined;
  intents: Intents;
}) {
  const [draft, setDraft] = useState(current ?? suggested ?? "");
  const [sending, setSending] = useState(false);
  const cleaned = cleanName(draft);
  // Nothing typed yet is not an error to show.
  const problem = draft.trim() === "" ? undefined : nameProblem(draft);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (cleaned === undefined || cleaned === current) return;
    setSending(true);
    if (await intents.setName(cleaned)) setDraft(cleaned);
    setSending(false);
  };

  return (
    <Card withBorder padding="lg">
      <Title order={3} mb="sm">
        Your name
      </Title>
      <form onSubmit={submit}>
        <Group align="flex-start" wrap="nowrap">
          <TextInput
            flex={1}
            aria-label="Your name"
            placeholder="Pat from Accounts"
            maxLength={nameMax() * 2}
            value={draft}
            error={problem}
            onChange={(event) => setDraft(event.currentTarget.value)}
          />
          <Button type="submit" loading={sending} disabled={cleaned === undefined || cleaned === current}>
            {current === undefined ? "Clock in" : "Rename"}
          </Button>
        </Group>
      </form>
    </Card>
  );
}
