export async function POST(request) {
  const body = await request.arrayBuffer();
  await fetch("https://httpbin.org/post", {
    method: "POST",
    body: body,
    headers: { "Content-Type": "application/octet-stream" },
  });
  return Response.json({ ok: true });
}