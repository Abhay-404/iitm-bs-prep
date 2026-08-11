import { Suspense } from "react";
import { AskScreen } from "@/components/AskScreen";

export default function AskPage() {
  return (
    <Suspense fallback={null}>
      <AskScreen />
    </Suspense>
  );
}
