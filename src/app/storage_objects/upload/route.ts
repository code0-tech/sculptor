import type {NextRequest} from "next/server"

// External rewrites clone and truncate large bodies. Stream the original request to the
// gateway, which checks the multipart attachment or signed PUT against its storage limit.
const upload = async (request: NextRequest) => {
    const graphql = process.env.SAGITTARIUS_GRAPHQL_URL ?? "http://localhost:3010/graphql"
    const destination = new URL(process.env.SAGITTARIUS_UPLOAD_URL ?? "/storage_objects/upload", graphql)
    const headers = new Headers()
    const signature = request.nextUrl.searchParams.get("signature")
    if (request.method === "PUT" && signature) destination.searchParams.set("signature", signature)
    for (const name of ["content-type", "content-length", "authorization"]) {
        if (request.method === "PUT" && name === "authorization") continue
        const value = request.headers.get(name)
        if (value) headers.set(name, value)
    }
    const options: RequestInit & {duplex: "half"} = {
        method: request.method,
        body: request.body,
        headers,
        signal: request.signal,
        duplex: "half",
        cache: "no-store",
        redirect: "error"
    }
    try {
        const response = await fetch(destination, options)
        return new Response(response.body, {
            status: response.status,
            headers: {"Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}
        })
    } catch {
        return Response.json({message: "Couldn’t reach the file storage service."}, {status: 502})
    }
}

export const POST = upload
export const PUT = upload
