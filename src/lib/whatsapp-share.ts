export function buildWeddingInvitationMessage(invitationUrl: string, guestName?: string) {
  const greeting = guestName?.trim() ? [`Yth. ${guestName.trim()},`, ""] : [];
  return [
    "Assalamu'alaikum. Wr. Wb.",
    "",
    ...greeting,
    "Dengan Rahmat dan Ridho Allah SWT, kami bermaksud memberikan kabar gembira serta memohon doa restu Bapak/Ibu/Saudara/i pada acara pernikahan kami. Silakan klik tautan berikut untuk menuju undangan pernikahan kami:",
    "",
    invitationUrl,
    "",
    "Merupakan suatu kehormatan dan kebahagiaan apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu pada acara pernikahan kami.",
    "Atas perhatiannya, kami sampaikan terima kasih.",
    "",
    "Wassalamu'alaikum. Wr. Wb.",
  ].join("\n");
}

export function buildWhatsAppShareUrl(phone: string | null, message: string) {
  const digits = phone?.replace(/\D/g, "") ?? "";
  const recipient = digits.startsWith("00")
    ? digits.slice(2)
    : digits.startsWith("0")
      ? `62${digits.slice(1)}`
      : digits.startsWith("8")
        ? `62${digits}`
        : digits;
  const recipientPath = recipient ? `/${recipient}` : "";

  return `https://wa.me${recipientPath}?text=${encodeURIComponent(message)}`;
}
