// Dialogs can close in parent-first or child-first order. Keep a single body
// scroll lock until the last dialog leaves the top layer.
const subscriptions = new Set<() => void>()
const changed = () => subscriptions.forEach((fn) => fn())
export function subscribeDialog(fn: () => void) {
  subscriptions.add(fn)
  return () => {
    subscriptions.delete(fn)
  }
}
const stack = new Set<HTMLDialogElement>()
let restore = ''
export function showDialog(element: HTMLDialogElement) {
  const opener = document.activeElement
  element.showModal()
  if (!stack.size) {
    restore = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  }
  stack.add(element)
  changed()
  return () => {
    const wasTop = topDialog() === element
    stack.delete(element)
    element.close()
    if (!stack.size) document.body.style.overflow = restore
    const parent = topDialog()
    if (
      wasTop &&
      opener instanceof HTMLElement &&
      opener.isConnected &&
      (!parent || parent.contains(opener)) &&
      opener !== document.activeElement
    ) {
      opener.focus({ preventScroll: true })
    }
    changed()
  }
}
export function topDialog() {
  return [...stack].findLast((el) => el.open && el.isConnected)
}
