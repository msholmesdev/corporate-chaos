// A full-screen message while there is nothing to draw: connecting, or the connection failed.

import { Button, Center, Loader, Stack, Text } from "@mantine/core";

export interface StatusAction {
  label: string;
  onClick: () => void;
}

export function StatusScreen(props: { message: string; detail?: string; loading?: boolean; actions?: StatusAction[] }) {
  return (
    <Center h="100vh" p="md">
      <Stack align="center" gap="sm">
        {props.loading && <Loader />}
        <Text size="lg">{props.message}</Text>
        {props.detail && (
          <Text c="dimmed" size="sm" ta="center" maw={420}>
            {props.detail}
          </Text>
        )}
        {props.actions?.map((action) => (
          <Button key={action.label} variant="default" onClick={action.onClick}>
            {action.label}
          </Button>
        ))}
      </Stack>
    </Center>
  );
}
