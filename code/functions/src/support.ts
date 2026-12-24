export const ticketNumber = (id: string) => `T-${id.slice(0, 6).toUpperCase()}`

export function supportAlert(id: string) {
  return {
    subject: `[Window ${ticketNumber(id)}] New support activity`,
    text: `Open supportTickets/${id} and its messages in the Firebase console. Check the category and complaint deadline before replying.`,
  }
}
