import { NextResponse } from 'next/server';


export async function GET() {
  return NextResponse.json(
    { keys: [] },
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=300',
      },
    }
  );
}
