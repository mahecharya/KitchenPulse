export function handleError(error, req, res, next) {
  if (error.status === 400)
    return res.status(400).json({ message: error.type ? 'Invalid request.' : error.message })
  const hints = [
    ['Insufficient stock', 'Insufficient stock. Check inventory or receive a delivery first.'],
    ['duplicate key', 'This name or transaction already exists. Check the list before retrying.'],
    ['exceeds ordered', 'Delivery exceeds the outstanding amount.'],
    ['Pieces must', 'Use whole numbers for pieces.'],
    ['recursive input', 'A batch cannot consume its own output.'],
  ]
  if (!/^2[23]/.test(error.code || '')) {
    console.error('Request failed', error.code)
    return res
      .status(503)
      .json({ message: 'Could not confirm the transaction. Refresh and check the list.' })
  }
  const match = hints.find(([text]) => error.message.includes(text))
  res
    .status(409)
    .json({ message: match?.[1] || 'Check the selected items and quantities. No changes were saved.' })
}
