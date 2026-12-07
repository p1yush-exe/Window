import { Link, useNavigate } from 'react-router'
import { buttonClass } from '@/components/ui'
import { Download, ICON, Smartphone } from '@/components/icons'
import { AuthFrame } from '@/features/auth/AuthPages'
import { APK_URL } from '@/lib/platform'

/** Sellers are steered to the Android app; the browser remains available for testing. */
export function VendorDownloadPage() {
  const navigate = useNavigate()
  return (
    <AuthFrame title="Selling happens in the app" subtitle="Camera, cropping and shop tools are built for your phone.">
      <div className="space-y-3">
        <Smartphone size={40} strokeWidth={1.5} absoluteStrokeWidth className="text-link" aria-hidden="true" />
        <p className="text-[15px] text-pencil-gray">Install Window on Android to list products with your camera, manage your shops and answer likes on the go.</p>
        <a href={APK_URL} target="_blank" rel="noreferrer" className={buttonClass('primary', 'lg', 'w-full')}>
          <Download {...ICON} aria-hidden="true" /> Download the Android app
          <span className="sr-only"> (opens GitHub releases in a new tab)</span>
        </a>
        <button
          type="button"
          onClick={() => {
            sessionStorage.setItem('window.webVendorOk', '1')
            navigate('/vendor/home', { replace: true })
          }}
          className="min-h-11 w-full py-2 text-center font-mono text-[12px] text-pencil-gray uppercase underline"
        >
          Continue in the browser anyway
        </button>
        <Link to="/feed" className="block py-2 text-center font-mono text-[12px] text-pencil-gray uppercase underline">Back to shopping</Link>
      </div>
    </AuthFrame>
  )
}
