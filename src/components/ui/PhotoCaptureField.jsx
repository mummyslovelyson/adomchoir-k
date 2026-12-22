import { useState, useRef, useEffect } from 'react'
import { Camera, Upload, Trash2, Check, RefreshCw, X } from 'lucide-react'
import { Modal } from './Feedback'

const compressImageToDataUrl = (source, maxDim = 640, quality = 0.85) => {
  const width = source.videoWidth || source.naturalWidth || source.width || maxDim
  const height = source.videoHeight || source.naturalHeight || source.height || maxDim
  const scale = Math.min(1, maxDim / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const ctx = canvas.getContext('2d')
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}

export default function PhotoCaptureField({
  value = '',
  onChange,
  label = 'Profile Photograph',
  hint = 'Upload an image or take a photo with your camera (under 2MB).',
  initials = 'A',
}) {
  const fileInputRef = useRef(null)
  const videoRef = useRef(null)
  const streamRef = useRef(null)

  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [cameraReady, setCameraReady] = useState(false)
  const [capturedPreview, setCapturedPreview] = useState('')
  const [uploadError, setUploadError] = useState('')

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    setCameraReady(false)
  }

  useEffect(() => {
    return () => stopCameraStream()
  }, [])

  const startCamera = async () => {
    setCameraError('')
    setCapturedPreview('')
    setCameraOpen(true)

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera preview is not supported in this browser. Please use Upload Photo instead.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
      }
      setCameraReady(true)
    } catch (err) {
      setCameraError(err?.message || 'Camera access was denied. Please allow camera permission or upload an image file.')
    }
  }

  const closeCamera = () => {
    stopCameraStream()
    setCapturedPreview('')
    setCameraError('')
    setCameraOpen(false)
  }

  const capturePhoto = () => {
    if (!videoRef.current) return
    const dataUrl = compressImageToDataUrl(videoRef.current)
    setCapturedPreview(dataUrl)
    stopCameraStream()
  }

  const confirmCapturedPhoto = () => {
    if (!capturedPreview) return
    setUploadError('')
    onChange?.(capturedPreview)
    closeCamera()
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploadError('')
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Please select an image file smaller than 5MB.')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const compressed = compressImageToDataUrl(img)
        onChange?.(compressed)
      }
      img.onerror = () => setUploadError('Unable to read the selected image file.')
      img.src = String(reader.result || '')
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="space-y-2">
      {label && <label className="label">{label}</label>}
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-ink-200 bg-ink-50/60 p-3.5">
        {value ? (
          <img
            src={value}
            alt="Profile preview"
            className="h-16 w-16 shrink-0 rounded-full border-2 border-white object-cover shadow"
          />
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-100 text-lg font-bold text-brand-700">
            {initials?.charAt(0)?.toUpperCase() || 'A'}
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-secondary btn-sm"
            >
              <Upload size={14} /> Upload Photo
            </button>
            <button
              type="button"
              onClick={startCamera}
              className="btn-secondary btn-sm"
            >
              <Camera size={14} /> Take Photo
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange?.('')}
                className="btn-ghost btn-sm text-brand-600 hover:bg-brand-50"
              >
                <Trash2 size={14} /> Remove
              </button>
            )}
          </div>
          {hint && <p className="text-[11px] text-ink-500">{hint}</p>}
          {uploadError && <p className="text-xs text-brand-600">{uploadError}</p>}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      <Modal open={cameraOpen} onClose={closeCamera} title="Take Profile Photo" size="sm">
        <div className="space-y-4">
          {cameraError ? (
            <div className="rounded-xl border border-brand-200 bg-brand-50 p-4 text-xs text-brand-700">
              <p>{cameraError}</p>
              <button
                type="button"
                onClick={() => {
                  closeCamera()
                  fileInputRef.current?.click()
                }}
                className="btn-secondary btn-sm mt-3"
              >
                <Upload size={14} /> Upload from Device Instead
              </button>
            </div>
          ) : capturedPreview ? (
            <div className="space-y-3 text-center">
              <img
                src={capturedPreview}
                alt="Captured selfie"
                className="mx-auto aspect-square w-64 rounded-xl border border-ink-200 object-cover"
              />
              <div className="flex justify-center gap-2">
                <button type="button" onClick={startCamera} className="btn-secondary btn-sm">
                  <RefreshCw size={14} /> Retake
                </button>
                <button type="button" onClick={confirmCapturedPhoto} className="btn-primary btn-sm">
                  <Check size={14} /> Use Photo
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-center">
              <div className="relative mx-auto aspect-square w-64 overflow-hidden rounded-xl bg-ink-900">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full -scale-x-100 object-cover"
                />
                {!cameraReady && (
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-white/80">
                    Starting camera...
                  </div>
                )}
              </div>
              <div className="flex justify-center gap-2">
                <button type="button" onClick={closeCamera} className="btn-secondary btn-sm">
                  <X size={14} /> Cancel
                </button>
                <button type="button" onClick={capturePhoto} disabled={!cameraReady} className="btn-primary btn-sm">
                  <Camera size={14} /> Capture Photo
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  )
}
