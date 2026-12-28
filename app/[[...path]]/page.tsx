import Portal from "../portal";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<{ code?: string | string[] }>;
}) {
  const [route] = (await params).path ?? [];
  if (route !== "login" && !(await cookies()).has("ep_session")) {
    const code = (await searchParams).code;
    redirect(
      route === "join"
        ? "/login?code=" +
            encodeURIComponent(typeof code === "string" ? code : "")
        : "/login",
    );
  }
  return <Portal />;
}
