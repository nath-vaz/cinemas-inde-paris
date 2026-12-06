import { loadData } from "@/lib/data";
import Programme from "./Programme";

export default function Home() {
  const data = loadData();
  return <Programme data={data} />;
}
