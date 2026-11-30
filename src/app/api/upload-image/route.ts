import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
    // 只允許已登入的使用者上傳
    const session = await auth();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const apiKey = process.env.IMGBB_API_KEY;
    if (!apiKey) {
        return NextResponse.json(
            { error: "Server misconfigured: missing IMGBB_API_KEY" },
            { status: 500 }
        );
    }

    const incoming = await req.formData();
    const image = incoming.get("image");
    if (!(image instanceof Blob)) {
        return NextResponse.json({ error: "No image provided" }, { status: 400 });
    }

    // 限制大小（10MB）
    if (image.size > 10 * 1024 * 1024) {
        return NextResponse.json({ error: "File too large" }, { status: 413 });
    }

    const formData = new FormData();
    formData.append("image", image);

    const upstream = await fetch(
        `https://api.imgbb.com/1/upload?key=${apiKey}`,
        { method: "POST", body: formData }
    );

    const data = await upstream.json();
    return NextResponse.json(data, { status: upstream.status });
}