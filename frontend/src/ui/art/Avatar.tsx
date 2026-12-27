import type { ReactNode } from "react";
import { Ankylo } from "./dinosaurs/Ankylo";
import { Bronto } from "./dinosaurs/Bronto";
import { Ptero } from "./dinosaurs/Ptero";
import { Rex } from "./dinosaurs/Rex";
import { Stego } from "./dinosaurs/Stego";
import { Trike } from "./dinosaurs/Trike";

/** The dinosaurs a child can be, by the server's names. */
export const DINOSAURS = {
  trike: { called: "Triceratops", picture: <Trike /> },
  rex: { called: "T. rex", picture: <Rex /> },
  stego: { called: "Stegosaurus", picture: <Stego /> },
  bronto: { called: "Long-neck", picture: <Bronto /> },
  ptero: { called: "Pterosaur", picture: <Ptero /> },
  ankylo: { called: "Ankylosaurus", picture: <Ankylo /> },
} satisfies Record<string, { called: string; picture: ReactNode }>;

export type AvatarName = keyof typeof DINOSAURS;

/** Fills the space it's given. */
export const Avatar = ({ name }: { name: AvatarName }) => (
  <span data-testid="avatar" data-avatar={name} className="block size-full">
    {DINOSAURS[name].picture}
  </span>
);
