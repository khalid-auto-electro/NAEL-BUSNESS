import { QRCodeSVG } from 'qrcode.react'

export default function ShopQR({ shop }) {
  if (!shop || !shop.public_qr_token) {
    return <p>QR ديال المحل غير متوفر</p>
  }

  const customerLink =
    window.location.origin + '/?shop=' + shop.public_qr_token

  function downloadQR() {
    const svg = document.getElementById('shop-qr-' + shop.id)

    if (!svg) return

    const svgData = new XMLSerializer().serializeToString(svg)

    const blob = new Blob([svgData], {
      type: 'image/svg+xml;charset=utf-8'
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = 'shop-' + shop.id + '-QR.svg'
    link.click()

    URL.revokeObjectURL(url)
  }

  return (
    <div style={{
      background: '#ffffff',
      color: '#222222',
      padding: '20px',
      margin: '15px',
      borderRadius: '12px',
      textAlign: 'center'
    }}>
      <h3>QR الخاص بالمحل</h3>

      <QRCodeSVG
        id={'shop-qr-' + shop.id}
        value={customerLink}
        size={180}
        level="H"
      />

      <p>{shop.name}</p>

      <button onClick={downloadQR}>
        تحميل QR للطباعة
      </button>
    </div>
  )
}