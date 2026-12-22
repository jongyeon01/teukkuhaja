import { SiteHeader } from "@/components/SiteHeader";
import { NarrowScreenNotice } from "@/components/NarrowScreenNotice";
import { NewRoom } from "./NewRoom";

export default function NewRoomPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <NewRoom />
      <NarrowScreenNotice />
    </div>
  );
}
