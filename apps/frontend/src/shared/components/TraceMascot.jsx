import neutral from '@/assets/trace/neutra.svg'
import wave from '@/assets/trace/acenando-olhos-abertos.svg'
import happyWave from '@/assets/trace/acenando-feliz.svg'
import confused from '@/assets/trace/confusa-404.svg'
import celebrating from '@/assets/trace/comemorando.svg'
import { cn } from '@/lib/utils'

const variants = {
  neutral: { src: neutral },
  wave: { src: wave },
  happyWave: { src: happyWave },
  confused: { src: confused },
  celebrating: { src: celebrating, width: 1268 },
}

/**
 * @param {{
 *   variant?: keyof typeof variants,
 *   size?: number | string,
 *   className?: string,
 *   alt?: string,
 * }} props
 */
function TraceMascot({ variant = 'neutral', size = 96, className, alt = '' }) {
  const { src, width = 1254 } = Object.hasOwn(variants, variant)
    ? variants[variant]
    : variants.neutral

  return (
    <img
      data-slot="trace-mascot"
      src={src}
      alt={alt}
      width={width}
      height={1254}
      decoding="async"
      className={cn(
        'block h-auto w-(--trace-size) max-w-full shrink-0 object-contain',
        className,
      )}
      style={{ '--trace-size': typeof size === 'number' ? `${size}px` : size }}
    />
  )
}

export { TraceMascot }
