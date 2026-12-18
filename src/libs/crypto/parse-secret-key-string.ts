// @lapo/asn1js is here for backward compatibility with Legacy Signer key files.
import { ASN1 } from '@lapo/asn1js';
import { Base64 } from '@lapo/asn1js/base64.js';
import { Conversions, KeyAlgorithm, PrivateKey } from 'casper-js-sdk';
import { t } from 'i18next';

import { ErrorMessages } from '@src/constants';

import { AsymmetricKeys } from './create-asymmetric-key';

export function parseSecretKeyString(fileContents: string): {
  publicKeyHex: string;
  secretKeyBase64: string;
} {
  const der = Base64.unarmor(fileContents);
  const decodedString: string = ASN1.decode(der).toPrettyString();
  const algorithm = getAlgorithm(decodedString);

  let keyPair: AsymmetricKeys;
  switch (algorithm) {
    case 'Ed25519':
      {
        const privateKey = PrivateKey.fromPem(
          fileContents,
          KeyAlgorithm.ED25519
        );
        const publicKey = privateKey.publicKey;

        keyPair = { secretKey: privateKey, publicKey };
      }
      break;

    case 'Secp256K1':
      {
        const privateKey = PrivateKey.fromPem(
          fileContents,
          KeyAlgorithm.SECP256K1
        );
        const publicKey = privateKey.publicKey;

        keyPair = { secretKey: privateKey, publicKey };
      }
      break;

    default:
      throw Error(
        t(ErrorMessages.secretKeyFile.INVALID_FILE_CONTENTS.description)
      );
  }

  if (!keyPair.secretKey) {
    throw new Error(
      t(ErrorMessages.secretKeyFile.INVALID_FILE_CONTENTS.description)
    );
  }

  return {
    secretKeyBase64: Conversions.encodeBase64(keyPair.secretKey.toBytes()),
    publicKeyHex: keyPair.publicKey.toHex(false)
  };
}

// Matched by OID: @lapo/asn1js renames the display names (curveEd25519 became ed25519 in 2.1.4).
const ED25519_OID = /(^|[^\d.])1\.3\.101\.112(?![\d.])/;
const SECP256K1_OID = /(^|[^\d.])1\.3\.132\.0\.10(?![\d.])/;

function getAlgorithm(content: string): 'Ed25519' | 'Secp256K1' | undefined {
  if (ED25519_OID.test(content)) {
    return 'Ed25519';
  } else if (SECP256K1_OID.test(content)) {
    return 'Secp256K1';
  }
  return undefined;
}
