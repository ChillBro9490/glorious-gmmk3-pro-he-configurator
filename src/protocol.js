// Glorious HE protokoll – szándékosan szűk engedélylista.
// Ebben a verzióban kizárólag a polling parancs építhető fel.

export const HE_COMMANDS = Object.freeze({
  polling: 0x04,
});

export const POLLING_RATES = Object.freeze({
  8000: 0,
  4000: 1,
  2000: 2,
  1000: 3,
  500: 4,
  250: 5,
  125: 6,
});

function checksum(command) {
  let sum = 0;
  for (let i = 0; i < 7; i += 1) sum += command[i];
  return 255 - (sum & 0xff);
}

function buildFrame(command, params = []) {
  if (!Object.values(HE_COMMANDS).includes(command)) {
    throw new RangeError("Ez a parancs nincs engedélyezve ebben a verzióban.");
  }
  if (params.length > 6) throw new RangeError("Túl sok parancsparaméter.");

  const frame = new Uint8Array(64);
  frame[0] = command;
  params.forEach((value, index) => {
    if (!Number.isInteger(value) || value < 0 || value > 255) {
      throw new RangeError("Érvénytelen parancsparaméter.");
    }
    frame[index + 1] = value;
  });
  frame[7] = checksum(frame);
  return frame;
}

export function pollingFrame(profile, hz) {
  if (!Number.isInteger(profile) || profile < 0 || profile > 2) {
    throw new RangeError("A profil csak 1, 2 vagy 3 lehet.");
  }
  const code = POLLING_RATES[hz];
  if (code === undefined) throw new RangeError("Nem támogatott polling érték.");
  return buildFrame(HE_COMMANDS.polling, [profile, code]);
}

export function frameChecksumIsValid(frame) {
  return frame instanceof Uint8Array && frame.length === 64 && frame[7] === checksum(frame);
}
