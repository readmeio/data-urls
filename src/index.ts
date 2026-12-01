const DATA_URL_REGEX =
  /^data:([a-z]+\/[a-z0-9-+.]+(;[a-z0-9-.!#$%*+.{}|~`]+=[a-z0-9-.!#$%*+.{}()_|~`]+)*)?(;base64)?,([a-z0-9!$&',()*+;=\-._~:@/?%\s<>]*?)$/i;

/**
 * Decode `%XX` escapes in a data URL payload.
 *
 * Each escape is one byte (RFC 2397): `%FF` becomes U+00FF so it can be read back
 * as the byte 0xff. Invalid escapes are left unchanged.
 *
 */
function percentDecode(input: string) {
  return input.replace(/%([0-9a-f]{2})/gi, (_match: string, hex: string) => {
    return String.fromCharCode(Number.parseInt(hex, 16));
  });
}

/**
 * Determine if a given data URL is valid or not.
 *
 * @see {@link https://developer.mozilla.org/en-US/docs/data_URIs}
 * @see {@link http://tools.ietf.org/html/rfc2397}
 * @see {@link http://tools.ietf.org/html/rfc2396#section2}
 */
function validate(str: string) {
  return DATA_URL_REGEX.test((str || '').trim());
}

export interface DataURL {
  // biome-ignore lint/suspicious/noExplicitAny: `additionalProperties: true`
  [k: string]: any;
  base64: boolean;
  contentType?: string;
  data: string;
  mediaType?: string;
  name?: string;
  toBuffer: () => Buffer;
}

/**
 * Parse a given data URL into its individual parts.
 *
 */
function parse(str: string) {
  if (!validate(str)) {
    return false;
  }

  const parts = str.trim().match(DATA_URL_REGEX);
  const parsed = {} as DataURL;

  if (parts[1]) {
    parsed.mediaType = parts[1].toLowerCase();

    const mediaTypeParts = parts[1].split(';').map(x => {
      // `name` attributes are for filenames so we shouldn't lowercase them as some filesystems are
      // case-sensitive.
      if (x.startsWith('name=')) {
        return x;
      }

      return x.toLowerCase();
    });

    parsed.contentType = mediaTypeParts[0];

    mediaTypeParts.slice(1).forEach(attribute => {
      const p = attribute.split('=');
      parsed[p[0]] = p[1];
    });
  }

  parsed.base64 = !!parts[parts.length - 2];
  parsed.data = parts[parts.length - 1] || '';

  parsed.toBuffer = () => {
    const decoded = percentDecode(parsed.data);

    // Non-base64 payloads are the percent-decoded bytes. Latin-1 keeps `%FF` as
    // 0xff; UTF-8 would encode that character as 0xc3 0xbf.
    return Buffer.from(decoded, parsed.base64 ? 'base64' : 'latin1');
  };

  return parsed;
}

export { parse, validate };
