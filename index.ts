const getDocumentId = (fileName: string): string => {
  const match: RegExpMatchArray | null = fileName.match(/(.+)(?:.pdf)/);
  if (match === null) {
    throw new Error(`Invalid file name: ${fileName}`);
  }

  return match[1]!;
};

const getFileName = (header: string | null): string | null => {
  if (!header) return null;

  const filenameStarMatch = header.match(
    /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i,
  );

  if (filenameStarMatch?.[1]) {
    const raw = filenameStarMatch[1].trim().replace(/^"(.*)"$/, "$1");

    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }

  const filenameMatch = header.match(/filename\s*=\s*([^;]+)/i);
  if (filenameMatch?.[1]) {
    return filenameMatch[1].trim().replace(/^"(.*)"$/, "$1");
  }

  return null;
};

const encodeContentDisposition = (filename: string): string => {
  const ascii = filename
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/["\\]/g, "_");

  const utf8 = encodeURIComponent(filename);

  return `attachment; filename="${ascii}"; filename*=UTF-8''${utf8}`;
};

const server = Bun.serve({
  hostname: "0.0.0.0",
  port: 8081,
  routes: {
    "/render/:fileName": {
      GET: async (request) => {
        const { fileName } = request.params;

        const documentId = getDocumentId(fileName);

        const url: string = `https://docs.google.com/document/d/${documentId}/export?format=pdf`;

        const response: Response = await fetch(url, {
          method: "GET",
        });

        if (!response.ok) {
          throw new Error(
            `Failed to export document ${documentId} (${response.status}): ${response.statusText}`,
          );
        }

        const blob: Blob = await response.blob();

        const outputFileName =
          getFileName(response.headers.get("Content-Disposition")) ?? fileName;

        return new Response(blob, {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": encodeContentDisposition(outputFileName),
          },
        });
      },
    },
  },
});
