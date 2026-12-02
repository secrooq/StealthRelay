import { NextRequest, NextResponse } from 'next/server';


export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'DAV': '1, 2, 3, addressbook, access-control',
      'Allow': 'OPTIONS, GET, HEAD, POST, PUT, DELETE, PROPFIND, REPORT',
      'MS-Author-Via': 'DAV'
    }
  });
}

export async function PROPFIND(req: NextRequest) {
  const xml = `<?xml version="1.0" encoding="utf-8" ?>
<D:multistatus xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:carddav">
  <D:response>
    <D:href>/api/carddav/</D:href>
    <D:propstat>
      <D:prop>
        <D:resourcetype>
          <D:collection/>
        </D:resourcetype>
        <D:displayname>Stealth Contacts Address Book</D:displayname>
        <D:current-user-principal>
          <D:href>/api/carddav/principals/user/</D:href>
        </D:current-user-principal>
        <C:addressbook-home-set>
          <D:href>/api/carddav/addressbooks/user/</D:href>
        </C:addressbook-home-set>
      </D:prop>
      <D:status>HTTP/1.1 200 OK</D:status>
    </D:propstat>
  </D:response>
</D:multistatus>`;

  return new NextResponse(xml, {
    status: 207,
    headers: {
      'Content-Type': 'application/xml; charset="utf-8"',
      'DAV': '1, 2, 3, addressbook',
      'MS-Author-Via': 'DAV'
    }
  });
}

export async function GET() {
  return NextResponse.json({
    protocol: 'CardDAV RFC 6352',
    name: 'Stealth Contacts CardDAV Sync Server',
    principalsUrl: '/api/carddav/principals/user/',
    addressbookUrl: '/api/carddav/addressbooks/user/default/',
    supportedClients: ['Thunderbird', 'Outlook (CalDAV Synchronizer)', 'Apple Contacts', 'eM Client'],
    encryption: 'End-to-End Encrypted Storage'
  });
}
