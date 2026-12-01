import "@mantine/core/styles.css";
import "@mantine/notifications/styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { loadDomain } from "./domain/domain.ts";
import { Root } from "./Root.tsx";

const container = document.getElementById("root");
if (!container) throw new Error("index.html has no #root");

// The module's rules have to be loaded before anything checks a name with them.
void loadDomain().then(() => {
  createRoot(container).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  );
});
