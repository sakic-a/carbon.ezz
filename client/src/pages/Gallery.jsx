import { useState, useMemo, useRef, useEffect } from "react";
import { Search, X, ChevronLeft, ChevronRight, Layers } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { useShop } from "../context/ShopContext";
import { getImageUrl, getGalleryWebpSrcSet } from "../utils/imageUrl";
import {
  GALLERY_BRANDS,
  GALLERY_JOB_TYPES,
  getBrandLabel,
  getJobTypeLabel,
  normalizeSearchText,
} from "../data/galleryCategories";

function getPostPhotos(image) {
  if (!image) return [];
  const extra = Array.isArray(image.extra_images) ? image.extra_images : [];
  return [image.src, ...extra].filter(Boolean);
}

function buildImageSearchIndex(image) {
  const parts = [];
  if (image.title) parts.push(image.title);
  if (
    image.alt &&
    image.alt !== "Carbon.ez Gallery Image" &&
    !/^\d{8}_\d+/.test(image.alt)
  ) {
    parts.push(image.alt);
  }
  if (image.car_brand) {
    parts.push(image.car_brand);
    parts.push(getBrandLabel(image.car_brand, "bs") || "");
    parts.push(getBrandLabel(image.car_brand, "en") || "");
    if (image.car_brand === "vw") parts.push("volkswagen");
  }
  if (Array.isArray(image.job_types)) {
    for (const jobId of image.job_types) {
      parts.push(jobId);
      parts.push(getJobTypeLabel(jobId, "bs") || "");
      parts.push(getJobTypeLabel(jobId, "en") || "");
      if (jobId === "carbon") parts.push("karbon karbonski");
      if (jobId === "alcantara") parts.push("alkantara");
    }
  }
  return normalizeSearchText(parts.join(" "));
}

function GalleryPostCard({ image, lang, loadingLabel, onOpenLightbox }) {
  const photos = useMemo(() => getPostPhotos(image), [image]);
  const [slideIdx, setSlideIdx] = useState(0);
  const touchStartRef = useRef(null);
  const didSwipeRef = useRef(false);

  const total = photos.length;
  const safeIdx = slideIdx < total ? slideIdx : 0;

  const brandLabel = getBrandLabel(image.car_brand, lang);
  const jobLabels = Array.isArray(image.job_types)
    ? image.job_types.map((j) => getJobTypeLabel(j, lang)).filter(Boolean)
    : [];
  const hasOverlay =
    Boolean(image.title) || Boolean(brandLabel) || jobLabels.length > 0;

  const goPrev = (e) => {
    if (e) e.stopPropagation();
    setSlideIdx((prev) => (prev > 0 ? prev - 1 : total - 1));
  };

  const goNext = (e) => {
    if (e) e.stopPropagation();
    setSlideIdx((prev) => (prev < total - 1 ? prev + 1 : 0));
  };

  const handleTouchStart = (e) => {
    if (total <= 1) return;
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    didSwipeRef.current = false;
  };

  const handleTouchEnd = (e) => {
    if (total <= 1 || !touchStartRef.current) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
      didSwipeRef.current = true;
      if (dx < 0) {
        setSlideIdx((prev) => (prev < total - 1 ? prev + 1 : 0));
      } else {
        setSlideIdx((prev) => (prev > 0 ? prev - 1 : total - 1));
      }
    }
  };

  const handleCardClick = () => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    onOpenLightbox(image, safeIdx);
  };

  return (
    <div
      onClick={handleCardClick}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-shadow bg-gray-100 relative group aspect-[4/5] cursor-pointer select-none"
    >
      <div className="absolute inset-0 flex items-center justify-center text-gray-400 z-0 text-sm">
        {loadingLabel}
      </div>

      {/* Sliding track */}
      <div
        className="flex w-full h-full relative z-10 transition-transform duration-300 ease-out"
        style={{ transform: `translateX(-${safeIdx * 100}%)` }}
      >
        {photos.map((photoSrc, i) => {
          const webpSrcSet = getGalleryWebpSrcSet(photoSrc);
          // Eagerly render main cover & neighbors; lazy-load deeper slides until swiped near
          const shouldRender = i === 0 || Math.abs(i - safeIdx) <= 1;
          return (
            <div key={`${photoSrc}-${i}`} className="w-full h-full shrink-0">
              {shouldRender && (
                <picture className="block w-full h-full">
                  {webpSrcSet && (
                    <source
                      type="image/webp"
                      srcSet={webpSrcSet}
                      sizes="(min-width: 1280px) 390px, (min-width: 768px) 31vw, (min-width: 640px) 46vw, 92vw"
                    />
                  )}
                  <img
                    src={getImageUrl(photoSrc)}
                    alt={
                      image.title
                        ? `${image.title} (${i + 1}/${total})`
                        : image.alt || "Carbon.ez Gallery Image"
                    }
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                  />
                </picture>
              )}
            </div>
          );
        })}
      </div>

      {/* Multi-photo counter pill */}
      {total > 1 && (
        <div className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 bg-black/70 text-white text-xs font-bold px-2.5 py-1 rounded-full backdrop-blur-sm pointer-events-none">
          <Layers size={13} />
          <span>
            {safeIdx + 1}/{total}
          </span>
        </div>
      )}

      {/* Prev / Next arrows on card */}
      {total > 1 && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label={lang === "bs" ? "Prethodna slika" : "Previous photo"}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/60 hover:bg-black text-white flex items-center justify-center opacity-85 md:opacity-0 md:group-hover:opacity-100 transition-opacity"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label={lang === "bs" ? "Sljedeća slika" : "Next photo"}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/60 hover:bg-black text-white flex items-center justify-center opacity-85 md:opacity-0 md:group-hover:opacity-100 transition-opacity"
          >
            <ChevronRight size={18} />
          </button>
        </>
      )}

      {/* Bottom dots + title & category overlay */}
      {(hasOverlay || total > 1) && (
        <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-4 pt-10 pointer-events-none">
          {total > 1 && (
            <div className="flex justify-center gap-1.5 mb-2.5 pointer-events-auto">
              {photos.map((_, dotIdx) => (
                <button
                  key={dotIdx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSlideIdx(dotIdx);
                  }}
                  aria-label={`Slide ${dotIdx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    dotIdx === safeIdx
                      ? "w-5 bg-primary"
                      : "w-1.5 bg-white/60 hover:bg-white"
                  }`}
                />
              ))}
            </div>
          )}
          {image.title && (
            <h3 className="text-white font-bold text-sm leading-snug mb-1.5">
              {image.title}
            </h3>
          )}
          {(brandLabel || jobLabels.length > 0) && (
            <div className="flex flex-wrap gap-1.5">
              {brandLabel && (
                <span className="bg-primary text-black text-[11px] font-extrabold px-2 py-0.5 rounded-full">
                  {brandLabel}
                </span>
              )}
              {jobLabels.map((lbl) => (
                <span
                  key={lbl}
                  className="bg-white/20 text-white text-[11px] font-semibold px-2 py-0.5 rounded-full backdrop-blur-sm"
                >
                  {lbl}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function GalleryLightboxModal({ post, initialIndex = 0, lang, onClose }) {
  const photos = useMemo(() => getPostPhotos(post), [post]);
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const touchStartRef = useRef(null);

  const total = photos.length;
  const safeIdx = activeIndex < total ? activeIndex : 0;
  const brandLabel = getBrandLabel(post?.car_brand, lang);
  const jobLabels = Array.isArray(post?.job_types)
    ? post.job_types.map((j) => getJobTypeLabel(j, lang)).filter(Boolean)
    : [];

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
      if (total > 1 && e.key === "ArrowLeft") {
        setActiveIndex((prev) => (prev > 0 ? prev - 1 : total - 1));
      }
      if (total > 1 && e.key === "ArrowRight") {
        setActiveIndex((prev) => (prev < total - 1 ? prev + 1 : 0));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, total]);

  if (!post || total === 0) return null;

  const handleTouchStart = (e) => {
    if (total <= 1) return;
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e) => {
    if (total <= 1 || !touchStartRef.current) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        setActiveIndex((prev) => (prev < total - 1 ? prev + 1 : 0));
      } else {
        setActiveIndex((prev) => (prev > 0 ? prev - 1 : total - 1));
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex flex-col justify-between p-4 md:p-8 select-none"
      onClick={onClose}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top bar */}
      <div
        className="flex items-center justify-between text-white max-w-5xl w-full mx-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-sm font-bold text-white/80">
          {total > 1 ? `${safeIdx + 1} / ${total}` : ""}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={lang === "bs" ? "Zatvori prikaz" : "Close viewer"}
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
        >
          <X size={20} />
        </button>
      </div>

      {/* Main image stage */}
      <div
        className="relative flex-1 flex items-center justify-center my-3 max-w-5xl w-full mx-auto min-h-0"
        onClick={(e) => e.stopPropagation()}
      >
        {total > 1 && (
          <button
            type="button"
            onClick={() =>
              setActiveIndex((prev) => (prev > 0 ? prev - 1 : total - 1))
            }
            aria-label={lang === "bs" ? "Prethodna slika" : "Previous photo"}
            className="absolute left-1 md:left-3 z-20 w-10 h-10 md:w-12 md:h-12 rounded-full bg-black/60 hover:bg-primary text-white hover:text-black flex items-center justify-center transition-colors shadow-lg"
          >
            <ChevronLeft size={24} />
          </button>
        )}

        <img
          key={photos[safeIdx]}
          src={getImageUrl(photos[safeIdx])}
          alt={
            post.title
              ? `${post.title} (${safeIdx + 1}/${total})`
              : post.alt || "Carbon.ez Gallery Image"
          }
          className="max-h-[72vh] max-w-full object-contain rounded-xl shadow-2xl"
          draggable={false}
        />

        {total > 1 && (
          <button
            type="button"
            onClick={() =>
              setActiveIndex((prev) => (prev < total - 1 ? prev + 1 : 0))
            }
            aria-label={lang === "bs" ? "Sljedeća slika" : "Next photo"}
            className="absolute right-1 md:right-3 z-20 w-10 h-10 md:w-12 md:h-12 rounded-full bg-black/60 hover:bg-primary text-white hover:text-black flex items-center justify-center transition-colors shadow-lg"
          >
            <ChevronRight size={24} />
          </button>
        )}
      </div>

      {/* Caption & thumbnail strip */}
      <div
        className="max-w-3xl w-full mx-auto text-center space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        {(post.title || brandLabel || jobLabels.length > 0) && (
          <div>
            {post.title && (
              <h2 className="text-white font-bold text-base md:text-lg mb-1.5">
                {post.title}
              </h2>
            )}
            <div className="flex flex-wrap justify-center gap-1.5">
              {brandLabel && (
                <span className="bg-primary text-black text-xs font-extrabold px-2.5 py-0.5 rounded-full">
                  {brandLabel}
                </span>
              )}
              {jobLabels.map((lbl) => (
                <span
                  key={lbl}
                  className="bg-white/15 text-white text-xs font-semibold px-2.5 py-0.5 rounded-full"
                >
                  {lbl}
                </span>
              ))}
            </div>
          </div>
        )}

        {total > 1 && (
          <div className="flex justify-center gap-2 overflow-x-auto py-1">
            {photos.map((thumbSrc, idx) => (
              <button
                key={`${thumbSrc}-${idx}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`w-14 h-14 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                  idx === safeIdx
                    ? "border-primary scale-105 opacity-100"
                    : "border-transparent opacity-55 hover:opacity-90"
                }`}
              >
                <img
                  src={getImageUrl(thumbSrc)}
                  alt={`Thumbnail ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Gallery() {
  const { t, lang } = useLanguage();
  const { galleryImages } = useShop();
  const [visibleCount, setVisibleCount] = useState(9);
  const [selectedBrand, setSelectedBrand] = useState("all");
  const [selectedJob, setSelectedJob] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [lightboxState, setLightboxState] = useState(null);

  const images = useMemo(() => galleryImages || [], [galleryImages]);

  const filteredImages = useMemo(() => {
    const queryTokens = normalizeSearchText(searchQuery)
      .split(/\s+/)
      .filter(Boolean);

    return images.filter((img) => {
      if (selectedBrand !== "all" && img.car_brand !== selectedBrand) {
        return false;
      }
      if (selectedJob !== "all") {
        const jobs = Array.isArray(img.job_types) ? img.job_types : [];
        if (!jobs.includes(selectedJob)) return false;
      }
      if (queryTokens.length > 0) {
        const haystack = buildImageSearchIndex(img);
        if (!queryTokens.every((tok) => haystack.includes(tok))) {
          return false;
        }
      }
      return true;
    });
  }, [images, selectedBrand, selectedJob, searchQuery]);

  const hasActiveFilters =
    selectedBrand !== "all" || selectedJob !== "all" || searchQuery.trim() !== "";

  const resetFilters = () => {
    setSelectedBrand("all");
    setSelectedJob("all");
    setSearchQuery("");
    setVisibleCount(9);
  };

  return (
    <div className="py-16 bg-white min-h-screen">
      <div className="container mx-auto px-4">
        <h1 className="text-3xl font-bold text-center mb-4 text-primary">
          {t("nav", "gallery")}
        </h1>
        <p className="text-center text-gray-600 mb-8 max-w-2xl mx-auto">
          {t("gallery", "subtitle")}
        </p>

        {/* Search & Category Filters */}
        <div className="max-w-4xl mx-auto mb-10 space-y-5 bg-gray-50 border border-gray-200 rounded-2xl p-5">
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(9);
              }}
              placeholder={
                lang === "bs"
                  ? "Pretraži galeriju (npr. Golf 7, Audi A4, karbon, Alcantara...)"
                  : "Search gallery (e.g. Golf 7, Audi A4, carbon, Alcantara...)"
              }
              className="w-full pl-10 pr-10 py-2.5 bg-white border border-gray-300 rounded-xl text-sm outline-none focus:border-black transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setVisibleCount(9);
                }}
                aria-label={lang === "bs" ? "Obriši pretragu" : "Clear search"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Car Brand Filter */}
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-2">
              {lang === "bs" ? "Marka vozila" : "Car Brand"}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedBrand("all");
                  setVisibleCount(9);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                  selectedBrand === "all"
                    ? "bg-black text-primary border-black"
                    : "bg-white text-gray-700 border-gray-300 hover:border-black"
                }`}
              >
                {lang === "bs" ? "Sve marke" : "All Brands"}
              </button>
              {GALLERY_BRANDS.map((brand) => {
                const active = selectedBrand === brand.id;
                return (
                  <button
                    key={brand.id}
                    type="button"
                    onClick={() => {
                      setSelectedBrand(active ? "all" : brand.id);
                      setVisibleCount(9);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                      active
                        ? "bg-black text-primary border-black"
                        : "bg-white text-gray-700 border-gray-300 hover:border-black"
                    }`}
                  >
                    {lang === "en" ? brand.labelEn : brand.labelBs}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Job Type Filter */}
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-gray-500 mb-2">
              {lang === "bs" ? "Vrsta rada" : "Type of Work"}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedJob("all");
                  setVisibleCount(9);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                  selectedJob === "all"
                    ? "bg-primary text-black border-primary"
                    : "bg-white text-gray-700 border-gray-300 hover:border-black"
                }`}
              >
                {lang === "bs" ? "Svi radovi" : "All Work"}
              </button>
              {GALLERY_JOB_TYPES.map((job) => {
                const active = selectedJob === job.id;
                return (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => {
                      setSelectedJob(active ? "all" : job.id);
                      setVisibleCount(9);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                      active
                        ? "bg-primary text-black border-primary"
                        : "bg-white text-gray-700 border-gray-300 hover:border-black"
                    }`}
                  >
                    {lang === "en" ? job.labelEn : job.labelBs}
                  </button>
                );
              })}
            </div>
          </div>

          {hasActiveFilters && (
            <div className="flex items-center justify-between pt-2 border-t border-gray-200 text-xs text-gray-600">
              <span>
                {lang === "bs"
                  ? `Prikazano ${filteredImages.length} od ${images.length} objava`
                  : `Showing ${filteredImages.length} of ${images.length} posts`}
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="font-bold text-black hover:text-primary underline"
              >
                {lang === "bs" ? "Poništi filtere" : "Reset filters"}
              </button>
            </div>
          )}
        </div>

        {/* Gallery Grid */}
        {filteredImages.length === 0 ? (
          <div className="text-center py-16 bg-gray-50 rounded-2xl border border-gray-100">
            <p className="text-gray-500 font-medium mb-4">
              {lang === "bs"
                ? "Nema pronađenih slika za odabrane filtere ili pretragu."
                : "No photos match your selected filters or search."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-5 py-2.5 rounded-full bg-primary text-black font-bold text-sm hover:bg-yellow-400 transition-colors"
              >
                {lang === "bs" ? "Prikaži sve slike" : "Show all photos"}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {filteredImages.slice(0, visibleCount).map((image, index) => (
              <GalleryPostCard
                key={image.id || image.src || index}
                image={image}
                lang={lang}
                loadingLabel={t("gallery", "loading")}
                onOpenLightbox={(post, slideIndex) =>
                  setLightboxState({ post, initialIndex: slideIndex })
                }
              />
            ))}
          </div>
        )}

        {visibleCount < filteredImages.length && (
          <div className="mt-12 flex justify-center">
            <button
              onClick={() => setVisibleCount((prev) => prev + 9)}
              className="bg-yellow-400 text-black font-bold py-3 px-8 rounded-full hover:bg-yellow-500 hover:scale-110 transition-all duration-300 shadow-lg"
            >
              {t("gallery", "loadMore")}
            </button>
          </div>
        )}
      </div>

      {lightboxState && (
        <GalleryLightboxModal
          post={lightboxState.post}
          initialIndex={lightboxState.initialIndex}
          lang={lang}
          onClose={() => setLightboxState(null)}
        />
      )}
    </div>
  );
}
