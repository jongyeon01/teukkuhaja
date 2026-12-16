"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { EntryForm } from "@/components/EntryForm";
import { useSeasonPhase } from "@/lib/season";

export function NewRoom() {
  const router = useRouter();
  const ended = useSeasonPhase() === "ended";

  // REQ-ENTRY-004/AC-5: 시즌 종료 후 /new → / (서버도 create_room을 ERR-ROOM-003으로 거부)
  useEffect(() => {
    if (ended) router.replace("/");
  }, [ended, router]);

  if (ended) return null;
  return <EntryForm mode="create" onEntered={(code) => router.push(`/t/${code}`)} />;
}
