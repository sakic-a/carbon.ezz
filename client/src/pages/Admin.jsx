import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useShop } from '../context/ShopContext';
import { useNavigate } from 'react-router-dom';
import { Package, MessageSquare, ShoppingBag, Trash2, Plus, Edit2, Sliders, Loader2, GripVertical, Image as ImageIcon, X } from 'lucide-react';
import {
    DndContext, closestCenter, PointerSensor, KeyboardSensor,
    useSensor, useSensors, DragOverlay
} from '@dnd-kit/core';
import {
    arrayMove, SortableContext, sortableKeyboardCoordinates,
    verticalListSortingStrategy, rectSortingStrategy, useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CATEGORIES } from '../data/categories';
import { GALLERY_BRANDS, GALLERY_JOB_TYPES, getBrandLabel, getJobTypeLabel } from '../data/galleryCategories';
import { getImageUrl } from '../utils/imageUrl';
import { compressImageFile } from '../utils/compressImage';
import { authFetch } from '../utils/authFetch';

const API_URL = import.meta.env.VITE_API_URL || "";
function SortableProductRow({ p, lang, reorderMode, onEdit, onDelete, onToggleStock }) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: p.id });
    const style = {
        transform: CSS.Transform.toString(transform),
        transition: transition ?? 'transform 220ms ease',
        opacity: isDragging ? 0 : 1,
    };
    return (
        <div
            ref={setNodeRef}
            style={style}
            className="flex items-center gap-4 p-3 border-b border-gray-100 last:border-0 bg-white hover:bg-gray-50"
        >
            {reorderMode && (
                <button
                    className="text-gray-300 hover:text-gray-500 cursor-grab active:cursor-grabbing p-1 touch-none shrink-0 transition-colors"
                    title="Drag to reorder"
                    {...attributes}
                    {...listeners}
                >
                    <GripVertical size={20} />
                </button>
            )}
            <img src={getImageUrl(p.image)} alt={p.name} className="w-12 h-12 object-cover rounded shrink-0" />
            <div className="flex-1 min-w-0">
                <div className="font-bold truncate">{lang === 'bs' ? (p.nameBs || p.name) : p.name}</div>
                <div className="text-sm text-gray-500">€{Number(p.price).toFixed(2)} · {p.category}</div>
            </div>
            <div className="flex gap-2 items-center shrink-0">
                <button
                    onClick={() => onToggleStock(p)}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all duration-200 ${p.is_in_stock !== false
                            ? 'bg-green-50 text-green-700 hover:bg-green-100 border border-green-200'
                            : 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200'
                        }`}
                    title={lang === 'bs' ? 'Kliknite da promijenite stanje' : 'Click to toggle stock status'}
                >
                    {p.is_in_stock !== false
                        ? (lang === 'bs' ? 'Na stanju' : 'In Stock')
                        : (lang === 'bs' ? 'Nije na stanju' : 'Out of Stock')
                    }
                </button>
                <button onClick={() => onEdit(p)} className="text-blue-500 hover:bg-blue-50 p-2 rounded transition-colors">
                    <Edit2 size={20} />
                </button>
                <button onClick={() => onDelete(p.id)} className="text-red-500 hover:bg-red-50 p-2 rounded transition-colors">
                    <Trash2 size={20} />
                </button>
            </div>
        </div>
    );
}

function SortableGalleryItem({ img, lang, onEdit, onDelete, reorderMode }) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: img.id });
    const style = {
        transform: CSS.Transform.toString(transform),
        transition: transition ?? 'transform 220ms ease',
        opacity: isDragging ? 0 : 1,
    };
    const brandLabel = getBrandLabel(img.car_brand, lang);
    const jobLabels = Array.isArray(img.job_types)
        ? img.job_types.map((j) => getJobTypeLabel(j, lang)).filter(Boolean)
        : [];
    const totalPhotos = 1 + (Array.isArray(img.extra_images) ? img.extra_images.length : 0);

    return (
        <div
            ref={setNodeRef}
            style={style}
            className="relative group aspect-square rounded-lg overflow-hidden border border-gray-200 shadow-sm bg-gray-50"
        >
            <img
                src={getImageUrl(img.src)}
                alt={img.title || img.alt || `Gallery Image ${img.id}`}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            {totalPhotos > 1 && (
                <span className="absolute top-2 right-2 bg-black/75 text-white text-[10px] font-bold px-2 py-0.5 rounded-full backdrop-blur-sm pointer-events-none">
                    {totalPhotos} {lang === 'bs' ? 'slike' : 'photos'}
                </span>
            )}
            {(img.title || brandLabel || jobLabels.length > 0) && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/55 to-transparent p-2.5 pt-6 pointer-events-none">
                    {img.title && (
                        <p className="text-white text-xs font-bold truncate mb-1">{img.title}</p>
                    )}
                    <div className="flex flex-wrap gap-1">
                        {brandLabel && (
                            <span className="bg-primary text-black text-[10px] font-extrabold px-1.5 py-0.5 rounded">
                                {brandLabel}
                            </span>
                        )}
                        {jobLabels.map((lbl) => (
                            <span key={lbl} className="bg-white/20 text-white text-[10px] font-medium px-1.5 py-0.5 rounded backdrop-blur-sm">
                                {lbl}
                            </span>
                        ))}
                    </div>
                </div>
            )}
            <div className={`absolute inset-0 bg-black/50 transition-opacity flex items-center justify-center gap-2 ${reorderMode ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                {reorderMode ? (
                    <button
                        type="button"
                        className="bg-white text-black p-2 rounded hover:bg-gray-200 transition-all duration-200 cursor-grab active:cursor-grabbing"
                        title="Drag to reorder"
                        {...attributes}
                        {...listeners}
                    >
                        <GripVertical size={20} />
                    </button>
                ) : (
                    <>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onEdit(img);
                            }}
                            className="bg-white text-black p-2 rounded hover:bg-primary transition-all duration-200"
                            title={lang === 'bs' ? 'Uredi naslov i kategorije' : 'Edit title & categories'}
                            onPointerDown={(e) => e.stopPropagation()}
                        >
                            <Edit2 size={16} />
                        </button>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                if (window.confirm(lang === 'bs' ? "Da li ste sigurni da želite obrisati ovu sliku?" : "Are you sure you want to delete this image?")) {
                                    onDelete(img.id);
                                }
                            }}
                            className="bg-red-500 text-white p-2 rounded hover:bg-red-600 transition-all duration-200"
                            title={lang === 'bs' ? 'Obriši sliku' : 'Delete Image'}
                            onPointerDown={(e) => e.stopPropagation()}
                        >
                            <Trash2 size={16} />
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}

export default function Admin() {
    const { user, authLoading, logout } = useAuth();
    const { t, lang } = useLanguage();
    const { products, addProduct, updateProduct, deleteProduct, galleryImages, addGalleryImages, reorderGalleryImages, updateGalleryImage, deleteGalleryImage } = useShop();
    const navigate = useNavigate();
    const [orders, setOrders] = useState([]);
    const [messages, setMessages] = useState([]);
    const [inquiries, setInquiries] = useState([]);
    const [loadErrors, setLoadErrors] = useState({});
    const [reloadKey, setReloadKey] = useState(0);
    const [activeTab, setActiveTab] = useState('orders');
    const [pName, setPName] = useState('');
    const [pNameBs, setPNameBs] = useState('');
    const [pPrice, setPPrice] = useState('');
    const [pCategory, setPCategory] = useState('accessories');
    const [pImage, setPImage] = useState('');
    const [pDescription, setPDescription] = useState('');
    const [pGallery, setPGallery] = useState([]);
    const [editingProductId, setEditingProductId] = useState(null);
    const [reorderMode, setReorderMode] = useState(false);
    const [orderedProducts, setOrderedProducts] = useState([]);
    const [activeId, setActiveId] = useState(null);

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const [uploadingMain, setUploadingMain] = useState(false);
    const [uploadingGallery, setUploadingGallery] = useState(false);
    const [dragOverMain, setDragOverMain] = useState(false);
    const [dragOverGallery, setDragOverGallery] = useState(false);
    const [dragOverGalleryTab, setDragOverGalleryTab] = useState(false);
    const [orderedGalleryImages, setOrderedGalleryImages] = useState([]);
    const [activeGalleryId, setActiveGalleryId] = useState(null);
    const [pendingGalleryPost, setPendingGalleryPost] = useState(null);
    const [savingPendingGallery, setSavingPendingGallery] = useState(false);
    const [editingGalleryImg, setEditingGalleryImg] = useState(null);
    const [uploadingEditGallery, setUploadingEditGallery] = useState(false);
    const [savingGalleryEdit, setSavingGalleryEdit] = useState(false);

    const uploadGalleryFilesToUrls = async (rawFiles) => {
        const initialFiles = Array.from(rawFiles || []).filter(f => f.type.startsWith('image/'));
        if (initialFiles.length === 0) return [];
        const files = await Promise.all(initialFiles.map(f => compressImageFile(f)));
        for (const file of files) {
            if (file.size > 10 * 1024 * 1024) {
                alert(lang === 'bs' ? `Fajl "${file.name}" je prevelik! Maksimalno 10MB.` : `File "${file.name}" is too large! Maximum limit is 10MB.`);
                return [];
            }
        }
        const formData = new FormData();
        files.forEach(f => formData.append('gallery', f));
        const res = await authFetch(`${API_URL}/api/upload-gallery`, {
            method: 'POST',
            body: formData
        });
        const data = await res.json();
        if (data.success && Array.isArray(data.imageUrls)) {
            return data.imageUrls;
        }
        alert(data.error || "Upload failed");
        return [];
    };

    const stageGalleryFiles = async (rawFiles) => {
        setUploadingGallery(true);
        try {
            const urls = await uploadGalleryFilesToUrls(rawFiles);
            if (urls.length > 0) {
                setPendingGalleryPost(prev => prev
                    ? { ...prev, photos: [...prev.photos, ...urls] }
                    : { photos: urls, title: '', carBrand: '', jobTypes: [] }
                );
            }
        } catch (err) {
            console.error(err);
            alert("Upload failed");
        } finally {
            setUploadingGallery(false);
        }
    };

    const handleUploadMoreForEdit = async (rawFiles) => {
        setUploadingEditGallery(true);
        try {
            const urls = await uploadGalleryFilesToUrls(rawFiles);
            if (urls.length > 0) {
                setEditingGalleryImg(prev => prev
                    ? { ...prev, photos: [...prev.photos, ...urls] }
                    : prev
                );
            }
        } catch (err) {
            console.error(err);
            alert("Upload failed");
        } finally {
            setUploadingEditGallery(false);
        }
    };

    const handlePublishPendingGallery = async () => {
        if (!pendingGalleryPost || pendingGalleryPost.photos.length === 0) return;
        setSavingPendingGallery(true);
        const [mainSrc, ...extraImages] = pendingGalleryPost.photos;
        const ok = await addGalleryImages([{
            src: mainSrc,
            extra_images: extraImages,
            title: pendingGalleryPost.title.trim() || null,
            car_brand: pendingGalleryPost.carBrand || null,
            job_types: pendingGalleryPost.jobTypes
        }]);
        setSavingPendingGallery(false);
        if (ok) {
            setPendingGalleryPost(null);
        } else {
            alert(lang === 'bs' ? 'Greška pri objavljivanju u galeriju.' : 'Failed to publish gallery post.');
        }
    };

    const handleSaveGalleryEdit = async (e) => {
        e.preventDefault();
        if (!editingGalleryImg || !editingGalleryImg.photos || editingGalleryImg.photos.length === 0) return;
        setSavingGalleryEdit(true);
        const [mainSrc, ...extraImages] = editingGalleryImg.photos;
        const ok = await updateGalleryImage(editingGalleryImg.id, {
            src: mainSrc,
            extra_images: extraImages,
            title: editingGalleryImg.title?.trim() || null,
            car_brand: editingGalleryImg.carBrand || null,
            job_types: editingGalleryImg.jobTypes || []
        });
        setSavingGalleryEdit(false);
        if (ok) {
            setEditingGalleryImg(null);
        } else {
            alert(lang === 'bs' ? 'Greška pri spašavanju izmjena.' : 'Failed to save changes.');
        }
    };

    const handleMainImageUpload = async (rawFile) => {
        if (!rawFile) return;
        setUploadingMain(true);
        const file = await compressImageFile(rawFile);
        if (file.size > 10 * 1024 * 1024) {
            setUploadingMain(false);
            alert("File is too large! Maximum limit is 10MB.");
            return;
        }
        const formData = new FormData();
        formData.append("image", file);
        try {
            const res = await authFetch(`${API_URL}/api/upload`, {
                method: "POST",
                body: formData,
            });
            const data = await res.json();
            if (data.success) {
                setPImage(data.imageUrl);
            } else {
                alert(data.error || "Failed to upload image.");
            }
        } catch (err) {
            console.error("Upload failed", err);
            alert("An error occurred during upload.");
        } finally {
            setUploadingMain(false);
        }
    };

    const handleGalleryUpload = async (rawFiles) => {
        if (!rawFiles || rawFiles.length === 0) return;
        setUploadingGallery(true);
        const files = await Promise.all(Array.from(rawFiles).map(f => compressImageFile(f)));
        for (const file of files) {
            if (file.size > 10 * 1024 * 1024) {
                setUploadingGallery(false);
                alert(`File "${file.name}" is too large! Maximum limit is 10MB.`);
                return;
            }
        }
        const formData = new FormData();
        files.forEach((file) => formData.append("gallery", file));
        try {
            const res = await authFetch(`${API_URL}/api/upload-gallery`, {
                method: "POST",
                body: formData,
            });
            const data = await res.json();
            if (data.success) {
                setPGallery((prev) => [...prev, ...data.imageUrls]);
            } else {
                alert(data.error || "Failed to upload gallery images.");
            }
        } catch (err) {
            console.error("Gallery upload failed", err);
            alert("An error occurred during gallery upload.");
        } finally {
            setUploadingGallery(false);
        }
    };
    useEffect(() => {
        if (authLoading) return;
        if (!user || user.role !== 'admin') {
            navigate('/login');
            return;
        }

        let cancelled = false;
        const loadList = async (key, path, setter) => {
            try {
                const res = await authFetch(`${API_URL}${path}`);
                if (!res.ok) {
                    if (!cancelled) setLoadErrors(prev => ({ ...prev, [key]: res.status }));
                    return;
                }
                const data = await res.json();
                if (cancelled) return;
                if (Array.isArray(data)) {
                    setter(data);
                    setLoadErrors(prev => ({ ...prev, [key]: null }));
                } else {
                    setLoadErrors(prev => ({ ...prev, [key]: 'format' }));
                }
            } catch (err) {
                console.error(`Failed to load ${key}`, err);
                if (!cancelled) setLoadErrors(prev => ({ ...prev, [key]: 'network' }));
            }
        };

        // Load individually so one failure doesn't block the others
        loadList('orders', '/api/admin/orders', setOrders);
        loadList('messages', '/api/admin/messages', setMessages);
        loadList('inquiries', '/api/admin/configurator-inquiries', setInquiries);

        return () => { cancelled = true; };
    }, [navigate, user, authLoading, reloadKey]);
    const handleStatusUpdate = async (orderId, status) => {
        try {
            await authFetch(`${API_URL}/api/orders/${orderId}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status })
            });
            setOrders(orders.map(o => o.id === orderId ? { ...o, status } : o));
        } catch (err) {
            console.error("Failed to update status", err);
        }
    };
    useEffect(() => {
        setOrderedProducts(products);
    }, [products]);

    useEffect(() => {
        setOrderedGalleryImages(galleryImages);
    }, [galleryImages]);

    const handleStartEdit = (p) => {
        setEditingProductId(p.id);
        setPName(p.name);
        setPNameBs(p.nameBs || '');
        setPPrice(p.price);
        setPCategory(p.category);
        setPImage(p.image);
        setPDescription(p.description || '');
        setPGallery(p.gallery || []);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleToggleStock = async (product) => {
        await updateProduct(product.id, {
            name: product.name,
            nameBs: product.nameBs,
            price: parseFloat(product.price),
            category: product.category,
            image: product.image,
            description: product.description,
            gallery: product.gallery,
            isInStock: product.is_in_stock === false
        });
    };

    const handleDragStart = ({ active }) => setActiveId(active.id);

    const handleDragEnd = ({ active, over }) => {
        setActiveId(null);
        if (!over || active.id === over.id) return;
        setOrderedProducts(prev => {
            const oldIndex = prev.findIndex(p => p.id === active.id);
            const newIndex = prev.findIndex(p => p.id === over.id);
            return arrayMove(prev, oldIndex, newIndex);
        });
    };

    const handleGalleryDragStart = ({ active }) => setActiveGalleryId(active.id);

    const handleGalleryDragEnd = ({ active, over }) => {
        setActiveGalleryId(null);
        if (!over || active.id === over.id) return;
        setOrderedGalleryImages(prev => {
            const oldIndex = prev.findIndex(img => img.id === active.id);
            const newIndex = prev.findIndex(img => img.id === over.id);
            return arrayMove(prev, oldIndex, newIndex);
        });
    };

    const handleSaveGalleryReorder = async () => {
        try {
            const reordered = orderedGalleryImages.map((img, idx) => ({
                id: img.id,
                sort_order: idx
            }));
            await reorderGalleryImages(reordered);
            setReorderMode(false);
        } catch (err) {
            console.error('Failed to save gallery order', err);
            alert('Failed to save order. Please try again.');
        }
    };

    const handleSaveReorder = async () => {
        try {
            const res = await authFetch(`${API_URL}/api/products/reorder`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ orderedIds: orderedProducts.map(p => p.id) }),
            });
            if (!res.ok) throw new Error(`${res.status}`);
            setReorderMode(false);
        } catch (err) {
            console.error('Failed to save order', err);
            alert('Failed to save order. Please try again.');
        }
    };

    const handleAddProduct = (e) => {
        e.preventDefault();
        const galleryArray = pGallery;
        if (editingProductId) {
            updateProduct(editingProductId, {
                name: pName,
                nameBs: pNameBs,
                price: parseFloat(pPrice),
                category: pCategory,
                image: pImage,
                description: pDescription,
                gallery: galleryArray,
                isInStock: products.find(prod => prod.id === editingProductId)?.is_in_stock !== false
            });
            setEditingProductId(null);
        } else {
            addProduct({
                name: pName,
                nameBs: pNameBs,
                price: parseFloat(pPrice),
                category: pCategory,
                image: pImage,
                description: pDescription,
                gallery: galleryArray,
                isInStock: true
            });
        }
        setPName('');
        setPNameBs('');
        setPPrice('');
        setPDescription('');
        setPGallery([]);
        setPImage('');
        setPCategory('accessories');
    };
    const handleReply = async (msgId, replyText) => {
        try {
            const res = await authFetch(`${API_URL}/api/messages/${msgId}/reply`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reply: replyText })
            });
            const data = await res.json();
            if (data.success) {
                setMessages(messages.map(m => m.id === msgId ? { ...m, reply: replyText } : m));
            }
        } catch (err) {
            console.error("Failed to reply", err);
        }
    };
    const handleDeleteInquiry = async (inquiryId) => {
        if (!window.confirm(t('faq', 'confirmDelete') || "Are you sure you want to delete this inquiry?")) return;
        try {
            const res = await authFetch(`${API_URL}/api/admin/configurator-inquiries/${inquiryId}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setInquiries(inquiries.filter(i => i.id !== inquiryId));
            }
        } catch (err) {
            console.error("Failed to delete inquiry", err);
        }
    };
    const handleInquiryReply = async (inqId, replyText) => {
        try {
            const res = await authFetch(`${API_URL}/api/admin/configurator-inquiries/${inqId}/reply`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reply: replyText })
            });
            const data = await res.json();
            if (data.success) {
                setInquiries(inquiries.map(i => i.id === inqId ? { ...i, reply: replyText } : i));
            }
        } catch (err) {
            console.error("Failed to reply to configurator inquiry", err);
        }
    };
    if (authLoading || !user || user.role !== 'admin') return null;

    const failedLists = Object.entries(loadErrors).filter(([, v]) => v);
    const listLabels = lang === 'bs'
        ? { orders: 'narudžbe', messages: 'poruke', inquiries: 'upiti' }
        : { orders: 'orders', messages: 'messages', inquiries: 'inquiries' };
    const failedLabels = failedLists.map(([k]) => listLabels[k]).join(', ');
    const authFailed = failedLists.some(([, v]) => v === 401 || v === 403);
    const networkFailed = failedLists.some(([, v]) => v === 'network');
    const failedStatuses = [...new Set(failedLists.map(([, v]) => v).filter(v => typeof v === 'number' && v !== 401 && v !== 403))];

    let loadErrorMessage = '';
    if (failedLists.length > 0) {
        if (authFailed) {
            loadErrorMessage = lang === 'bs'
                ? `Prijava je istekla ili nije važeća, pa se ne mogu učitati: ${failedLabels}. Odjavite se i prijavite ponovo.`
                : `Your login has expired or is invalid, so these could not be loaded: ${failedLabels}. Please log out and log in again.`;
        } else if (networkFailed) {
            loadErrorMessage = lang === 'bs'
                ? `Ne mogu se spojiti na server (mrežna ili CORS greška) pa se ne mogu učitati: ${failedLabels}.`
                : `Could not reach the server (network or CORS error), so these could not be loaded: ${failedLabels}.`;
        } else {
            loadErrorMessage = lang === 'bs'
                ? `Server je vratio grešku${failedStatuses.length ? ` (${failedStatuses.join(', ')})` : ''} pri učitavanju: ${failedLabels}.`
                : `The server returned an error${failedStatuses.length ? ` (${failedStatuses.join(', ')})` : ''} while loading: ${failedLabels}.`;
        }
    }

    return (
        <div className="py-16 bg-gray-50 min-h-screen">
            <div className="container mx-auto px-4">
                <h1 className="text-3xl font-bold mb-8 text-primary">{t('admin', 'title')}</h1>
                {loadErrorMessage && (
                    <div role="alert" className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-red-50 border border-red-200 text-red-800 rounded-lg p-4 text-sm">
                        <span>{loadErrorMessage}</span>
                        <div className="flex gap-2 shrink-0">
                            <button
                                type="button"
                                className="px-3 py-1.5 rounded bg-white border border-red-300 font-semibold hover:bg-red-100"
                                onClick={() => { setLoadErrors({}); setReloadKey(k => k + 1); }}
                            >
                                {lang === 'bs' ? 'Pokušaj ponovo' : 'Retry'}
                            </button>
                            {authFailed && (
                                <button
                                    type="button"
                                    className="px-3 py-1.5 rounded bg-red-600 text-white font-semibold hover:bg-red-700"
                                    onClick={() => { logout(); navigate('/login'); }}
                                >
                                    {lang === 'bs' ? 'Prijavi se ponovo' : 'Log in again'}
                                </button>
                            )}
                        </div>
                    </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-[250px_1fr] gap-8">
                    <div className="bg-white p-5 rounded-lg shadow-sm h-fit">
                        <button
                            className={`flex items-center gap-3 w-full p-3 rounded mb-2 text-left transition-colors ${activeTab === 'orders' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                            onClick={() => { setActiveTab('orders'); setReorderMode(false); }}
                        >
                            <Package size={20} /> {t('admin', 'orders')}
                        </button>
                        <button
                            className={`flex items-center gap-3 w-full p-3 rounded mb-2 text-left transition-colors ${activeTab === 'products' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                            onClick={() => setActiveTab('products')}
                        >
                            <ShoppingBag size={20} /> {t('admin', 'products')}
                        </button>
                        <button
                            className={`flex items-center gap-3 w-full p-3 rounded mb-2 text-left transition-colors ${activeTab === 'inquiries' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                            onClick={() => { setActiveTab('inquiries'); setReorderMode(false); }}
                        >
                            <Sliders size={20} /> {t('admin', 'inquiries')}
                        </button>
                        <button
                            className={`flex items-center gap-3 w-full p-3 rounded mb-2 text-left transition-colors ${activeTab === 'messages' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                            onClick={() => { setActiveTab('messages'); setReorderMode(false); }}
                        >
                            <MessageSquare size={20} /> {t('admin', 'messages')}
                        </button>
                        <button
                            className={`flex items-center gap-3 w-full p-3 rounded mb-2 text-left transition-colors ${activeTab === 'gallery' ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                            onClick={() => { setActiveTab('gallery'); setReorderMode(false); }}
                        >
                            <ImageIcon size={20} /> Gallery
                        </button>
                    </div>
                    <div className="bg-white p-8 rounded-lg shadow-sm min-w-0 overflow-hidden">
                        {activeTab === 'orders' && (
                            <div>
                                <h2 className="text-xl font-bold mb-6">{t('admin', 'orders')}</h2>
                                {orders.length === 0 ? (
                                    <p className="text-gray-500">{t('admin', 'noOrders')}</p>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="border-b border-gray-200">
                                                    <th className="p-3 font-semibold text-gray-500">Date</th>
                                                    <th className="p-3 font-semibold text-gray-500">Customer</th>
                                                    <th className="p-3 font-semibold text-gray-500">Total</th>
                                                    <th className="p-3 font-semibold text-gray-500">Items</th>
                                                    <th className="p-3 font-semibold text-gray-500">Shipping</th>
                                                    <th className="p-3 font-semibold text-gray-500">Status</th>
                                                    <th className="p-3 font-semibold text-gray-500">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {orders.map(order => (
                                                    <tr key={order.id} className="border-b border-gray-100 last:border-0">
                                                        <td className="p-3">{order.created_at ? new Date(order.created_at).toLocaleDateString("en-GB") : "—"}</td>
                                                        <td className="p-3 font-medium">{order.user}</td>
                                                        <td className="p-3">€{Number(order.total).toFixed(2)}</td>
                                                        <td className="p-3 text-sm text-gray-600">
                                                            {order.items.map(i => `${i.name} (x${i.quantity})`).join(', ')}
                                                        </td>
                                                        <td className="p-3 text-sm">
                                                            {order.shipping ? (
                                                                <div>
                                                                    {order.shipping.address}, {order.shipping.city}
                                                                    <br />
                                                                    <span className="text-gray-400">{order.shipping.phone}</span>
                                                                </div>
                                                            ) : '-'}
                                                        </td>
                                                        <td className="p-3">
                                                            <span className={`px-2 py-1 rounded-full text-xs font-bold ${order.status === 'Approved' ? 'bg-green-100 text-green-700' :
                                                                order.status === 'Declined' ? 'bg-red-100 text-red-700' :
                                                                    'bg-yellow-100 text-yellow-700'
                                                                }`}>
                                                                {order.status || 'Pending'}
                                                            </span>
                                                        </td>
                                                        <td className="p-3 flex gap-2">
                                                            {(!order.status || order.status === 'Pending') && (
                                                                <>
                                                                    <button
                                                                        onClick={() => handleStatusUpdate(order.id, 'Approved')}
                                                                        className="bg-green-500 text-white px-3 py-1 rounded text-xs hover:bg-green-600"
                                                                    >
                                                                        Approve
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleStatusUpdate(order.id, 'Declined')}
                                                                        className="bg-red-500 text-white px-3 py-1 rounded text-xs hover:bg-red-600"
                                                                    >
                                                                        Decline
                                                                    </button>
                                                                </>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        )}
                        {activeTab === 'products' && (
                            <div>
                                <h2 className="text-xl font-bold mb-6">{t('admin', 'products')}</h2>
                                <div className="bg-blue-50 p-6 rounded-lg border border-blue-100 mb-8">
                                    <h3 className="font-bold mb-4">{editingProductId ? t('admin', 'editProduct') : t('admin', 'addProduct')}</h3>
                                    <form onSubmit={handleAddProduct} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block mb-1 text-sm font-medium">{t('admin', 'productName')} (EN)</label>
                                            <input className="w-full p-2 border rounded" value={pName} onChange={(e) => setPName(e.target.value)} required />
                                        </div>
                                        <div>
                                            <label className="block mb-1 text-sm font-medium">{t('admin', 'productName')} (BS)</label>
                                            <input className="w-full p-2 border rounded" value={pNameBs} onChange={(e) => setPNameBs(e.target.value)} required />
                                        </div>
                                        <div>
                                            <label className="block mb-1 text-sm font-medium">{t('admin', 'productPrice')}</label>
                                            <div className="relative rounded-lg shadow-sm">
                                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                                    <span className="text-gray-500 sm:text-sm">€</span>
                                                </div>
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    className="w-full pl-8 p-2 border rounded outline-none focus:border-primary transition-colors"
                                                    value={pPrice}
                                                    onChange={(e) => setPPrice(e.target.value)}
                                                    required
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block mb-1 text-sm font-medium">{t('admin', 'productCategory')}</label>
                                            <select className="w-full p-2 border rounded" value={pCategory} onChange={e => setPCategory(e.target.value)}>
                                                {CATEGORIES.map(cat => (
                                                    <option key={cat.id} value={cat.id}>{cat.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block mb-2 text-sm font-bold text-gray-700">{t('admin', 'productImage')}</label>
                                            <div className="mt-1 flex flex-col items-start">
                                                {pImage ? (
                                                    <div className="relative group w-full max-w-[200px] h-[150px] rounded-lg overflow-hidden border border-gray-200 shadow-sm bg-gray-50">
                                                        <img
                                                            src={getImageUrl(pImage)}
                                                            alt="Preview"
                                                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                        />
                                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                            <button
                                                                type="button"
                                                                onClick={() => setPImage("")}
                                                                className="bg-red-500 text-white p-2 rounded-full hover:bg-red-600 transition-all duration-200 scale-90 group-hover:scale-100"
                                                                title="Remove Image"
                                                            >
                                                                <Trash2 size={16} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <label
                                                        className={`w-full max-w-[250px] h-[140px] flex flex-col items-center justify-center border-2 border-dashed rounded-lg cursor-pointer transition-all group ${dragOverMain ? 'border-primary bg-yellow-50/40 scale-[1.02]' : 'border-gray-300 hover:border-primary hover:bg-yellow-50/20'}`}
                                                        onDragOver={(e) => { e.preventDefault(); setDragOverMain(true); }}
                                                        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOverMain(false); }}
                                                        onDrop={(e) => { e.preventDefault(); setDragOverMain(false); handleMainImageUpload(e.dataTransfer.files[0]); }}
                                                    >
                                                        {uploadingMain ? (
                                                            <div className="flex flex-col items-center justify-center">
                                                                <Loader2 className="w-8 h-8 text-primary animate-spin mb-2" />
                                                                <span className="text-xs text-gray-500 font-medium">{t('admin', 'uploadingImage')}</span>
                                                            </div>
                                                        ) : (
                                                            <div className="flex flex-col items-center justify-center p-4 text-center">
                                                                <Plus className={`w-8 h-8 transition-colors mb-2 ${dragOverMain ? 'text-primary' : 'text-gray-400 group-hover:text-primary'}`} />
                                                                <span className={`text-sm font-semibold transition-colors ${dragOverMain ? 'text-primary' : 'text-gray-700 group-hover:text-primary'}`}>{dragOverMain ? 'Drop to upload' : t('admin', 'chooseMainImage')}</span>
                                                                <span className="text-xs text-gray-400 mt-1">{t('admin', 'maxSizeNotice')}</span>
                                                            </div>
                                                        )}
                                                        <input
                                                            type="file"
                                                            accept="image/*"
                                                            className="hidden"
                                                            disabled={uploadingMain}
                                                            onChange={(e) => handleMainImageUpload(e.target.files[0])}
                                                            required
                                                        />
                                                    </label>
                                                )}
                                            </div>
                                        </div>
                                        <div className="md:col-span-2">
                                            <label className="block mb-2 text-sm font-bold text-gray-700">{t('admin', 'productGallery')}</label>
                                            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4">
                                                {pGallery.map((img, idx) => (
                                                    <div key={idx} className="relative group aspect-square rounded-lg overflow-hidden border border-gray-200 shadow-sm bg-gray-50">
                                                        <img
                                                            src={getImageUrl(img)}
                                                            alt={`Gallery preview ${idx}`}
                                                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                        />
                                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setPGallery(pGallery.filter((_, i) => i !== idx));
                                                                }}
                                                                className="bg-red-500 text-white p-1.5 rounded-full hover:bg-red-600 transition-all duration-200 scale-90 group-hover:scale-100"
                                                                title="Delete Image"
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}

                                                {uploadingGallery && (
                                                    <div className="aspect-square flex flex-col items-center justify-center border border-gray-200 rounded-lg bg-gray-50">
                                                        <Loader2 className="w-6 h-6 text-primary animate-spin mb-1" />
                                                        <span className="text-[10px] text-gray-400">{t('admin', 'uploading')}</span>
                                                    </div>
                                                )}

                                                {pGallery.length < 10 && !uploadingGallery && (
                                                    <label
                                                        className={`aspect-square flex flex-col items-center justify-center border-2 border-dashed rounded-lg cursor-pointer transition-all group ${dragOverGallery ? 'border-primary bg-yellow-50/40 scale-[1.04]' : 'border-gray-300 hover:border-primary hover:bg-yellow-50/20'}`}
                                                        onDragOver={(e) => { e.preventDefault(); setDragOverGallery(true); }}
                                                        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOverGallery(false); }}
                                                        onDrop={(e) => { e.preventDefault(); setDragOverGallery(false); handleGalleryUpload(Array.from(e.dataTransfer.files)); }}
                                                    >
                                                        <Plus className={`w-6 h-6 transition-colors ${dragOverGallery ? 'text-primary' : 'text-gray-400 group-hover:text-primary'}`} />
                                                        <span className={`text-xs font-semibold transition-colors mt-1 ${dragOverGallery ? 'text-primary' : 'text-gray-700 group-hover:text-primary'}`}>{dragOverGallery ? 'Drop here' : t('admin', 'addImage')}</span>
                                                        <input
                                                            type="file"
                                                            multiple
                                                            accept="image/*"
                                                            className="hidden"
                                                            onChange={(e) => handleGalleryUpload(Array.from(e.target.files))}
                                                        />
                                                    </label>
                                                )}
                                            </div>
                                        </div>
                                        <div className="md:col-span-2">
                                            <label className="block mb-1 text-sm font-medium">{t('admin', 'description')}</label>
                                            <textarea className="w-full p-2 border rounded h-24" value={pDescription} onChange={e => setPDescription(e.target.value)} placeholder={t('admin', 'productDetailsPlaceholder')}></textarea>
                                        </div>
                                        <div className="md:col-span-2 flex gap-2">
                                            <button
                                                type="submit"
                                                disabled={uploadingMain || uploadingGallery}
                                                className="flex items-center gap-2 bg-primary text-black font-bold px-5 py-2 rounded-xl hover:bg-yellow-400 disabled:opacity-50 transition-colors"
                                            >
                                                {editingProductId ? <Edit2 size={18} /> : <Plus size={18} />} {editingProductId ? t('admin', 'update') : t('admin', 'save')}
                                            </button>
                                            {editingProductId && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setEditingProductId(null);
                                                        setPName('');
                                                        setPNameBs('');
                                                        setPPrice('');
                                                        setPDescription('');
                                                        setPGallery([]);
                                                        setPImage('');
                                                        setPCategory('accessories');
                                                    }}
                                                    className="bg-gray-200 text-gray-700 font-semibold px-5 py-2 rounded-xl hover:bg-gray-300 transition-colors"
                                                >
                                                    {t('admin', 'cancel')}
                                                </button>
                                            )}
                                        </div>
                                    </form>
                                </div>
                                <div className="flex justify-end mb-4">
                                    <button
                                        onClick={() => reorderMode ? handleSaveReorder() : setReorderMode(true)}
                                        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200 ${reorderMode ? 'bg-primary text-black shadow' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                                    >
                                        <GripVertical size={15} />
                                        {reorderMode ? t('admin', 'reorderDone') : t('admin', 'reorder')}
                                    </button>
                                </div>
                                <DndContext
                                    sensors={sensors}
                                    collisionDetection={closestCenter}
                                    onDragStart={handleDragStart}
                                    onDragEnd={handleDragEnd}
                                >
                                    <SortableContext
                                        items={orderedProducts.map(p => p.id)}
                                        strategy={verticalListSortingStrategy}
                                    >
                                        <div className="divide-y divide-gray-100 rounded-lg overflow-hidden border border-gray-100">
                                            {orderedProducts.map(p => (
                                                <SortableProductRow
                                                    key={p.id}
                                                    p={p}
                                                    lang={lang}
                                                    reorderMode={reorderMode}
                                                    onEdit={handleStartEdit}
                                                    onDelete={deleteProduct}
                                                    onToggleStock={handleToggleStock}
                                                />
                                            ))}
                                        </div>
                                    </SortableContext>
                                    <DragOverlay dropAnimation={{ duration: 180, easing: 'ease' }}>
                                        {activeId ? (() => {
                                            const p = orderedProducts.find(x => x.id === activeId);
                                            return p ? (
                                                <div className="flex items-center gap-4 p-3 bg-white rounded-xl shadow-2xl border-2 border-primary">
                                                    <GripVertical size={20} className="text-primary shrink-0" />
                                                    <img src={getImageUrl(p.image)} alt={p.name} className="w-12 h-12 object-cover rounded shrink-0" />
                                                    <div className="flex-1 min-w-0">
                                                        <div className="font-bold truncate">{lang === 'bs' ? (p.nameBs || p.name) : p.name}</div>
                                                        <div className="text-sm text-gray-500">€{Number(p.price).toFixed(2)} · {p.category}</div>
                                                    </div>
                                                </div>
                                            ) : null;
                                        })() : null}
                                    </DragOverlay>
                                </DndContext>
                            </div>
                        )}
                        {activeTab === 'messages' && (
                            <div>
                                <h2 className="text-xl font-bold mb-6">{t('admin', 'messages')}</h2>
                                {messages.length === 0 ? (
                                    <p className="text-gray-500">No messages received yet.</p>
                                ) : (
                                    <div className="space-y-4">
                                        {messages.map(msg => (
                                            <div key={msg.id} className="border border-gray-200 rounded-xl p-6 bg-white shadow-sm hover:shadow-md transition-shadow">
                                                <div className="flex flex-col md:flex-row justify-between border-b border-gray-100 pb-4 mb-4 gap-4">
                                                    <div className="min-w-0">
                                                        <h3 className="font-extrabold text-lg text-black break-words">{msg.name}</h3>
                                                        <p className="text-sm text-gray-500 break-words">
                                                            {msg.email}
                                                            {msg.phone && <a href={`tel:${msg.phone}`} className="ml-2 font-medium bg-gray-100 px-2 py-0.5 rounded text-xs text-gray-600 hover:bg-gray-200">{msg.phone}</a>}
                                                        </p>
                                                    </div>
                                                    <div className="text-right text-sm text-gray-400 font-semibold self-start md:self-center">
                                                        {msg.created_at ? new Date(msg.created_at).toLocaleString() : "—"}
                                                    </div>
                                                </div>
                                                <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 text-sm mb-4">
                                                    <h4 className="font-bold text-gray-800 mb-2 uppercase tracking-wider text-xs">Message:</h4>
                                                    <p className="text-gray-700 whitespace-pre-wrap break-words">{msg.message}</p>
                                                </div>
                                                {msg.reply ? (
                                                    <div className="bg-green-50 p-4 rounded-xl border border-green-100 mt-4">
                                                        <strong className="text-green-800 text-xs block mb-1">Reply:</strong>
                                                        <p className="text-green-900 whitespace-pre-wrap break-words">{msg.reply}</p>
                                                    </div>
                                                ) : (
                                                    <div className="flex gap-2 mt-4">
                                                        <input
                                                            type="text"
                                                            placeholder="Type a reply..."
                                                            className="flex-1 border p-2 rounded-xl text-sm outline-none focus:border-black"
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter') {
                                                                    handleReply(msg.id, e.target.value);
                                                                    e.target.value = '';
                                                                }
                                                            }}
                                                        />
                                                        <button
                                                            className="bg-primary text-black px-4 py-2 rounded-xl text-sm font-bold hover:bg-yellow-400"
                                                            onClick={(e) => {
                                                                const input = e.target.previousSibling;
                                                                handleReply(msg.id, input.value);
                                                                input.value = '';
                                                            }}
                                                        >
                                                            Send
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                        {activeTab === 'inquiries' && (
                            <div>
                                <h2 className="text-xl font-bold mb-6">{t('admin', 'inquiries')}</h2>
                                {inquiries.length === 0 ? (
                                    <p className="text-gray-500">{t('admin', 'noInquiries')}</p>
                                ) : (
                                    <div className="space-y-4">
                                        {inquiries.map(inq => (
                                            <div key={inq.id} className="border border-gray-200 rounded-xl p-6 bg-white shadow-sm hover:shadow-md transition-shadow relative">
                                                <button
                                                    onClick={() => handleDeleteInquiry(inq.id)}
                                                    className="absolute top-4 right-4 text-red-500 hover:text-red-700 hover:bg-red-50 p-2 rounded transition-colors"
                                                    title={t('admin', 'delete')}
                                                >
                                                    <Trash2 size={18} />
                                                </button>

                                                <div className="flex flex-col md:flex-row justify-between border-b border-gray-100 pb-4 mb-4 gap-4">
                                                    <div className="min-w-0">
                                                        <h3 className="font-extrabold text-lg text-black break-words">{inq.name}</h3>
                                                        <p className="text-sm text-gray-500 break-words">{inq.email} {inq.phone && <a href={`tel:${inq.phone}`} className="ml-2 font-medium bg-gray-100 px-2 py-0.5 rounded text-xs text-gray-600 hover:bg-gray-200">{inq.phone}</a>}</p>
                                                    </div>
                                                    <div className="text-right md:text-right text-sm text-gray-400 font-semibold self-start md:self-center">
                                                        {new Date(inq.created_at).toLocaleString()}
                                                    </div>
                                                </div>

                                                <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 text-sm mb-4">
                                                    <h4 className="font-bold text-gray-800 mb-2 uppercase tracking-wider text-xs">Specification:</h4>
                                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-2 text-gray-600 capitalize">
                                                        <div><span className="font-semibold">Model:</span> {inq.selected_model}</div>
                                                        <div><span className="font-semibold">Car Model:</span> {inq.car_model}</div>
                                                        <div><span className="font-semibold">Shape:</span> {t('configurator', inq.wheel_shape) || inq.wheel_shape}</div>
                                                        <div><span className="font-semibold">Top Grip:</span> {t('configurator', inq.top_material) || inq.top_material}</div>
                                                        <div><span className="font-semibold">Side Grips:</span> {t('configurator', inq.side_material) || inq.side_material}</div>
                                                        <div><span className="font-semibold">Bottom Grip:</span> {t('configurator', inq.bottom_material) || inq.bottom_material}</div>
                                                        <div>
                                                            <span className="font-semibold">Stitching:</span>{" "}
                                                            <span className="inline-flex items-center gap-1.5 font-medium text-black">
                                                                <span
                                                                    className="w-3 h-3 rounded-full border border-gray-300 inline-block"
                                                                    style={{
                                                                        backgroundColor: inq.thread_colour === 'white' ? '#ffffff' :
                                                                            inq.thread_colour === 'black' ? '#000000' : inq.thread_colour
                                                                    }}
                                                                />
                                                                {inq.thread_colour}
                                                            </span>
                                                        </div>
                                                        <div className="col-span-2 md:col-span-3">
                                                            <span className="font-semibold">Ring:</span>{" "}
                                                            {inq.ring_enabled ? (
                                                                <span className="inline-flex items-center gap-1.5 font-medium text-black">
                                                                    <span
                                                                        className="w-3 h-3 rounded-full border border-gray-300 inline-block"
                                                                        style={{ backgroundColor: inq.ring_colour }}
                                                                    />
                                                                    {inq.ring_colour}
                                                                </span>
                                                            ) : (
                                                                "No Ring"
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                {inq.notes && (
                                                    <div className="bg-yellow-50/50 rounded-xl p-4 border border-yellow-100 text-sm">
                                                        <h4 className="font-bold text-yellow-800 mb-1 uppercase tracking-wider text-xs">Customer Notes:</h4>
                                                        <p className="text-gray-700 italic break-words">&quot;{inq.notes}&quot;</p>
                                                    </div>
                                                )}

                                                {inq.reply ? (
                                                    <div className="bg-green-50 p-4 rounded-xl border border-green-100 mt-4">
                                                        <strong className="text-green-800 text-xs block mb-1">Reply:</strong>
                                                        <p className="text-green-900 whitespace-pre-wrap break-words">{inq.reply}</p>
                                                    </div>
                                                ) : (
                                                    <div className="flex gap-2 mt-4">
                                                        <input
                                                            type="text"
                                                            placeholder="Type a price offer or reply..."
                                                            className="flex-1 border p-2 rounded-xl text-sm outline-none focus:border-black"
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter') {
                                                                    handleInquiryReply(inq.id, e.target.value);
                                                                    e.target.value = '';
                                                                }
                                                            }}
                                                        />
                                                        <button
                                                            className="bg-primary text-black px-4 py-2 rounded-xl text-sm font-bold hover:bg-yellow-400"
                                                            onClick={(e) => {
                                                                const input = e.target.previousSibling;
                                                                handleInquiryReply(inq.id, input.value);
                                                                input.value = '';
                                                            }}
                                                        >
                                                            Send
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'gallery' && (
                            <div>
                                <div className="flex justify-between items-center mb-6">
                                    <h2 className="text-xl font-bold">Gallery</h2>
                                    <div className="flex gap-2">
                                        {reorderMode ? (
                                            <>
                                                <button onClick={() => { setReorderMode(false); setOrderedGalleryImages(galleryImages); }} className="bg-gray-200 text-gray-700 px-4 py-2 rounded-xl text-sm font-bold hover:bg-gray-300">
                                                    {t('admin', 'cancel') || 'Cancel'}
                                                </button>
                                                <button onClick={handleSaveGalleryReorder} className="bg-green-500 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-green-600">
                                                    {t('admin', 'reorderDone') || 'Save Order'}
                                                </button>
                                            </>
                                        ) : (
                                            <button onClick={() => setReorderMode(true)} className="flex items-center gap-2 bg-white border border-gray-200 px-4 py-2 rounded-xl text-sm font-bold hover:bg-gray-50">
                                                <GripVertical size={16} /> {t('admin', 'reorder') || 'Reorder'}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="mb-8">
                                    {uploadingGallery ? (
                                        <div className="w-full h-32 flex flex-col items-center justify-center border-2 border-gray-200 border-dashed rounded-xl bg-gray-50">
                                            <Loader2 className="w-8 h-8 text-primary animate-spin mb-2" />
                                            <span className="text-sm text-gray-500 font-medium">{t('admin', 'uploadingImage') || 'Uploading...'}</span>
                                        </div>
                                    ) : (
                                        <label
                                            className={`w-full h-32 flex flex-col items-center justify-center border-2 border-dashed rounded-xl cursor-pointer transition-all group ${dragOverGalleryTab ? 'border-primary bg-yellow-50/40 scale-[1.01]' : 'border-gray-300 hover:border-primary hover:bg-yellow-50/20'}`}
                                            onDragOver={(e) => { e.preventDefault(); setDragOverGalleryTab(true); }}
                                            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOverGalleryTab(false); }}
                                            onDrop={async (e) => {
                                                e.preventDefault();
                                                setDragOverGalleryTab(false);
                                                await stageGalleryFiles(e.dataTransfer.files);
                                            }}
                                        >
                                            <Plus className={`w-8 h-8 transition-colors mb-2 ${dragOverGalleryTab ? 'text-primary' : 'text-gray-400 group-hover:text-primary'}`} />
                                            <span className={`text-sm font-semibold transition-colors ${dragOverGalleryTab ? 'text-primary' : 'text-gray-700 group-hover:text-primary'}`}>
                                                {dragOverGalleryTab
                                                    ? (lang === 'bs' ? 'Spustite slike ovdje' : 'Drop images here')
                                                    : pendingGalleryPost
                                                        ? (lang === 'bs' ? 'Dodaj još slika u ovu objavu' : 'Add More Photos to This Post')
                                                        : (lang === 'bs' ? 'Nova objava u galeriji (1 ili više slika)' : 'New Gallery Post (1 or more photos)')}
                                            </span>
                                            <span className="text-xs text-gray-400 mt-1">
                                                {lang === 'bs'
                                                    ? 'Odaberite jednu ili više slika za istu objavu, izaberite glavnu sliku, naslov i kategorije'
                                                    : 'Select one or more photos for one post, pick the main cover, title & categories'}
                                            </span>
                                            <input
                                                type="file"
                                                multiple
                                                accept="image/*"
                                                className="hidden"
                                                onChange={async (e) => {
                                                    const selected = e.target.files;
                                                    await stageGalleryFiles(selected);
                                                    e.target.value = '';
                                                }}
                                            />
                                        </label>
                                    )}

                                    {pendingGalleryPost && pendingGalleryPost.photos.length > 0 && (
                                        <div className="mt-6 bg-gray-50 border border-gray-200 rounded-xl p-5 space-y-5">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-200 pb-3">
                                                <div>
                                                    <h3 className="font-bold text-base text-black">
                                                        {lang === 'bs'
                                                            ? `Nova objava (${pendingGalleryPost.photos.length} ${pendingGalleryPost.photos.length === 1 ? 'slika' : 'slika/e'})`
                                                            : `New Gallery Post (${pendingGalleryPost.photos.length} ${pendingGalleryPost.photos.length === 1 ? 'photo' : 'photos'})`}
                                                    </h3>
                                                    <p className="text-xs text-gray-500">
                                                        {lang === 'bs'
                                                            ? 'Prva slika je glavna naslovnica u galeriji; ostale se vide listanjem (swipe) ili klikom na objavu.'
                                                            : 'The first photo is the main cover in the gallery; the rest appear on swipe or click.'}
                                                    </p>
                                                </div>
                                                <div className="flex gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setPendingGalleryPost(null)}
                                                        className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-xs font-bold text-gray-700 hover:bg-gray-100"
                                                    >
                                                        {lang === 'bs' ? 'Otkaži' : 'Cancel'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={savingPendingGallery}
                                                        onClick={handlePublishPendingGallery}
                                                        className="px-4 py-1.5 rounded-lg bg-primary text-black text-xs font-extrabold hover:bg-yellow-400 disabled:opacity-50"
                                                    >
                                                        {savingPendingGallery
                                                            ? (lang === 'bs' ? 'Objavljujem...' : 'Publishing...')
                                                            : (lang === 'bs' ? 'Objavi u galeriju' : 'Publish Post')}
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Photos strip with Main selection */}
                                            <div>
                                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                                                    {lang === 'bs' ? 'Slike u objavi (kliknite "Glavna" za izbor naslovne slike)' : 'Photos in Post (click "Set Main" to choose cover)'}
                                                </label>
                                                <div className="flex flex-wrap gap-3">
                                                    {pendingGalleryPost.photos.map((photoUrl, idx) => (
                                                        <div
                                                            key={`${photoUrl}-${idx}`}
                                                            className={`w-28 h-28 rounded-xl overflow-hidden bg-gray-100 relative border-2 ${idx === 0 ? 'border-primary shadow-md' : 'border-gray-200'}`}
                                                        >
                                                            <img src={getImageUrl(photoUrl)} alt={`Slide ${idx + 1}`} className="w-full h-full object-cover" />
                                                            {idx === 0 ? (
                                                                <span className="absolute bottom-1.5 left-1.5 bg-primary text-black text-[10px] font-extrabold px-2 py-0.5 rounded-full shadow">
                                                                    {lang === 'bs' ? 'GLAVNA' : 'MAIN'}
                                                                </span>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setPendingGalleryPost(prev => {
                                                                        if (!prev) return prev;
                                                                        const chosen = prev.photos[idx];
                                                                        const rest = prev.photos.filter((_, i) => i !== idx);
                                                                        return { ...prev, photos: [chosen, ...rest] };
                                                                    })}
                                                                    className="absolute bottom-1.5 left-1.5 bg-black/75 hover:bg-primary text-white hover:text-black text-[10px] font-bold px-2 py-0.5 rounded-full transition-colors"
                                                                >
                                                                    {lang === 'bs' ? 'Postavi glavnu' : 'Set Main'}
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => setPendingGalleryPost(prev => {
                                                                    if (!prev) return prev;
                                                                    const nextPhotos = prev.photos.filter((_, i) => i !== idx);
                                                                    return nextPhotos.length > 0 ? { ...prev, photos: nextPhotos } : null;
                                                                })}
                                                                className="absolute top-1 right-1 bg-black/70 text-white p-1 rounded-full hover:bg-red-600"
                                                                title={lang === 'bs' ? 'Ukloni sliku' : 'Remove photo'}
                                                            >
                                                                <X size={12} />
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-4">
                                                <div>
                                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                                                        {lang === 'bs' ? 'Naslov objave' : 'Post Title'}
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={pendingGalleryPost.title}
                                                        onChange={(e) => setPendingGalleryPost(prev => prev ? { ...prev, title: e.target.value } : prev)}
                                                        placeholder={lang === 'bs' ? 'npr. VW Golf 7 R — Ravno dno, karbon i perforirana koža' : 'e.g. VW Golf 7 R — Flat-bottom carbon & perforated leather'}
                                                        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-black"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                                                        {lang === 'bs' ? 'Marka vozila' : 'Car Brand'}
                                                    </label>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {GALLERY_BRANDS.map((brand) => {
                                                            const active = pendingGalleryPost.carBrand === brand.id;
                                                            return (
                                                                <button
                                                                    key={brand.id}
                                                                    type="button"
                                                                    onClick={() => setPendingGalleryPost(prev => prev ? { ...prev, carBrand: active ? '' : brand.id } : prev)}
                                                                    className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${active ? 'bg-black text-primary border-black' : 'bg-white text-gray-700 border-gray-300 hover:border-black'}`}
                                                                >
                                                                    {lang === 'en' ? brand.labelEn : brand.labelBs}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                                                        {lang === 'bs' ? 'Vrsta rada (možete odabrati više)' : 'Job Type (select one or more)'}
                                                    </label>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {GALLERY_JOB_TYPES.map((job) => {
                                                            const active = pendingGalleryPost.jobTypes.includes(job.id);
                                                            return (
                                                                <button
                                                                    key={job.id}
                                                                    type="button"
                                                                    onClick={() => setPendingGalleryPost(prev => {
                                                                        if (!prev) return prev;
                                                                        const next = active
                                                                            ? prev.jobTypes.filter(j => j !== job.id)
                                                                            : [...prev.jobTypes, job.id];
                                                                        return { ...prev, jobTypes: next };
                                                                    })}
                                                                    className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${active ? 'bg-primary text-black border-primary' : 'bg-white text-gray-700 border-gray-300 hover:border-black'}`}
                                                                >
                                                                    {lang === 'en' ? job.labelEn : job.labelBs}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleGalleryDragStart} onDragEnd={handleGalleryDragEnd}>
                                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                                        <SortableContext items={orderedGalleryImages.map(img => img.id)} strategy={rectSortingStrategy}>
                                            {orderedGalleryImages.map((img) => (
                                                <SortableGalleryItem
                                                    key={img.id}
                                                    img={img}
                                                    lang={lang}
                                                    onEdit={(target) => setEditingGalleryImg({
                                                        id: target.id,
                                                        photos: [
                                                            target.src,
                                                            ...(Array.isArray(target.extra_images) ? target.extra_images : [])
                                                        ].filter(Boolean),
                                                        title: target.title || '',
                                                        carBrand: target.car_brand || '',
                                                        jobTypes: Array.isArray(target.job_types) ? target.job_types : []
                                                    })}
                                                    onDelete={deleteGalleryImage}
                                                    reorderMode={reorderMode}
                                                />
                                            ))}
                                        </SortableContext>
                                    </div>
                                    <DragOverlay>
                                        {activeGalleryId ? (
                                            <div className="aspect-square rounded-lg overflow-hidden border-2 border-primary shadow-xl bg-white opacity-80 scale-105">
                                                <img
                                                    src={getImageUrl(orderedGalleryImages.find(img => img.id === activeGalleryId)?.src)}
                                                    alt="Dragging"
                                                    className="w-full h-full object-cover"
                                                />
                                            </div>
                                        ) : null}
                                    </DragOverlay>
                                </DndContext>

                                {editingGalleryImg && (
                                    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setEditingGalleryImg(null)}>
                                        <form
                                            onClick={(e) => e.stopPropagation()}
                                            onSubmit={handleSaveGalleryEdit}
                                            className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto"
                                        >
                                            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                                                <h3 className="font-extrabold text-lg text-black">
                                                    {lang === 'bs' ? 'Uredi sliku galerije' : 'Edit Gallery Photo'}
                                                </h3>
                                                <button
                                                    type="button"
                                                    onClick={() => setEditingGalleryImg(null)}
                                                    className="p-1.5 rounded-lg text-gray-400 hover:text-black hover:bg-gray-100"
                                                >
                                                    <X size={18} />
                                                </button>
                                            </div>

                                            <div>
                                                <div className="flex items-center justify-between mb-2">
                                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                                                        {lang === 'bs'
                                                            ? `Slike u objavi (${editingGalleryImg.photos.length})`
                                                            : `Photos in Post (${editingGalleryImg.photos.length})`}
                                                    </label>
                                                    <label className="inline-flex items-center gap-1 text-xs font-bold text-black bg-gray-100 hover:bg-primary px-2.5 py-1 rounded-lg cursor-pointer transition-colors">
                                                        {uploadingEditGallery ? (
                                                            <Loader2 size={13} className="animate-spin" />
                                                        ) : (
                                                            <Plus size={13} />
                                                        )}
                                                        {lang === 'bs' ? 'Dodaj slike' : 'Add photos'}
                                                        <input
                                                            type="file"
                                                            multiple
                                                            accept="image/*"
                                                            className="hidden"
                                                            disabled={uploadingEditGallery}
                                                            onChange={async (e) => {
                                                                const selected = e.target.files;
                                                                await handleUploadMoreForEdit(selected);
                                                                e.target.value = '';
                                                            }}
                                                        />
                                                    </label>
                                                </div>
                                                <div className="flex flex-wrap gap-2.5">
                                                    {editingGalleryImg.photos.map((photoUrl, idx) => (
                                                        <div
                                                            key={`${photoUrl}-${idx}`}
                                                            className={`w-24 h-24 rounded-xl overflow-hidden bg-gray-100 relative border-2 ${idx === 0 ? 'border-primary shadow' : 'border-gray-200'}`}
                                                        >
                                                            <img src={getImageUrl(photoUrl)} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                                                            {idx === 0 ? (
                                                                <span className="absolute bottom-1 left-1 bg-primary text-black text-[9px] font-extrabold px-1.5 py-0.5 rounded-full">
                                                                    {lang === 'bs' ? 'GLAVNA' : 'MAIN'}
                                                                </span>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setEditingGalleryImg(prev => {
                                                                        if (!prev) return prev;
                                                                        const chosen = prev.photos[idx];
                                                                        const rest = prev.photos.filter((_, i) => i !== idx);
                                                                        return { ...prev, photos: [chosen, ...rest] };
                                                                    })}
                                                                    className="absolute bottom-1 left-1 bg-black/75 hover:bg-primary text-white hover:text-black text-[9px] font-bold px-1.5 py-0.5 rounded-full transition-colors"
                                                                >
                                                                    {lang === 'bs' ? 'Glavna' : 'Set Main'}
                                                                </button>
                                                            )}
                                                            {editingGalleryImg.photos.length > 1 && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setEditingGalleryImg(prev => prev ? {
                                                                        ...prev,
                                                                        photos: prev.photos.filter((_, i) => i !== idx)
                                                                    } : prev)}
                                                                    className="absolute top-1 right-1 bg-black/70 text-white p-0.5 rounded-full hover:bg-red-600"
                                                                    title={lang === 'bs' ? 'Ukloni sliku' : 'Remove photo'}
                                                                >
                                                                    <X size={11} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                                                    {lang === 'bs' ? 'Naslov slike' : 'Photo Title'}
                                                </label>
                                                <input
                                                    type="text"
                                                    value={editingGalleryImg.title}
                                                    onChange={(e) => setEditingGalleryImg(prev => ({ ...prev, title: e.target.value }))}
                                                    placeholder={lang === 'bs' ? 'npr. Audi RS6 — Karbon + Alcantara' : 'e.g. Audi RS6 — Carbon + Alcantara'}
                                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-black"
                                                />
                                            </div>

                                            <div>
                                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                                                    {lang === 'bs' ? 'Marka vozila' : 'Car Brand'}
                                                </label>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {GALLERY_BRANDS.map((brand) => {
                                                        const active = editingGalleryImg.carBrand === brand.id;
                                                        return (
                                                            <button
                                                                key={brand.id}
                                                                type="button"
                                                                onClick={() => setEditingGalleryImg(prev => ({ ...prev, carBrand: active ? '' : brand.id }))}
                                                                className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${active ? 'bg-black text-primary border-black' : 'bg-white text-gray-700 border-gray-300 hover:border-black'}`}
                                                            >
                                                                {lang === 'en' ? brand.labelEn : brand.labelBs}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                                                    {lang === 'bs' ? 'Vrsta rada (možete odabrati više)' : 'Job Type (select one or more)'}
                                                </label>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {GALLERY_JOB_TYPES.map((job) => {
                                                        const active = editingGalleryImg.jobTypes.includes(job.id);
                                                        return (
                                                            <button
                                                                key={job.id}
                                                                type="button"
                                                                onClick={() => setEditingGalleryImg(prev => ({
                                                                    ...prev,
                                                                    jobTypes: active
                                                                        ? prev.jobTypes.filter(j => j !== job.id)
                                                                        : [...prev.jobTypes, job.id]
                                                                }))}
                                                                className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${active ? 'bg-primary text-black border-primary' : 'bg-white text-gray-700 border-gray-300 hover:border-black'}`}
                                                            >
                                                                {lang === 'en' ? job.labelEn : job.labelBs}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                                                <button
                                                    type="button"
                                                    onClick={() => setEditingGalleryImg(null)}
                                                    className="px-4 py-2 rounded-xl border border-gray-300 text-sm font-bold text-gray-700 hover:bg-gray-50"
                                                >
                                                    {lang === 'bs' ? 'Otkaži' : 'Cancel'}
                                                </button>
                                                <button
                                                    type="submit"
                                                    disabled={savingGalleryEdit}
                                                    className="px-5 py-2 rounded-xl bg-primary text-black text-sm font-extrabold hover:bg-yellow-400 disabled:opacity-50"
                                                >
                                                    {savingGalleryEdit
                                                        ? (lang === 'bs' ? 'Spašavam...' : 'Saving...')
                                                        : (lang === 'bs' ? 'Sačuvaj izmjene' : 'Save Changes')}
                                                </button>
                                            </div>
                                        </form>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
