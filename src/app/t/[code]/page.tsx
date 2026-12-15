import { SiteHeader } from "@/components/SiteHeader";
import { RoomGate } from "./RoomGate";

export default async function RoomPage({ params }: PageProps<"/t/[code]">) {
  const { code } = await params;
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <RoomGate code={code} />
    </div>
  );
}
