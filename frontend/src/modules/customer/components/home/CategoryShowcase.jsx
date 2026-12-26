import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { applyCloudinaryTransform, buildCloudinarySrcSet, getCloudinaryLQIP } from '@/core/utils/imageUtils';

const CategoryShowcase = ({ categoryMap, subcategoryMap }) => {
  const navigate = useNavigate();

  // Group subcategories by their parentId (main category id)
  const categoriesWithSubcategories = useMemo(() => {
    const mainCategories = Object.values(categoryMap).filter(cat => cat.type === 'category' && cat._id !== 'all' && cat.name?.toLowerCase() !== 'all');
    const subcategories = Object.values(subcategoryMap).filter(sub => sub.type === 'subcategory');

    return mainCategories.map(mainCat => {
      const children = subcategories.filter(sub => sub.parentId === mainCat._id);
      return {
        ...mainCat,
        children
      };
    }).filter(cat => cat.children.length > 0); // Only show categories that have subcategories
  }, [categoryMap, subcategoryMap]);

  if (categoriesWithSubcategories.length === 0) {
    return null;
  }

  const handleSubcategoryClick = (categoryId, subcategoryId) => {
    window.scrollTo(0, 0);
    navigate(`/category/${categoryId}`, { state: { activeSubcategoryId: subcategoryId } });
  };

  return (
    <div className="w-full bg-white py-4 md:py-6">
      <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-[50px]">
        {categoriesWithSubcategories.map((category) => (
          <div key={category._id} className="mb-6 md:mb-8 last:mb-0">
            <div className="mb-3 md:mb-4">
              <h3 className="text-base sm:text-lg md:text-xl font-black text-slate-800 tracking-tight">
                {category.name}
              </h3>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-2.5 sm:gap-3.5 md:gap-4">
              {category.children.map((sub) => (
                <div
                  key={sub._id}
                  onClick={() => handleSubcategoryClick(category._id, sub._id)}
                  className="flex flex-col items-center gap-1.5 cursor-pointer group min-w-0"
                >
                  <div
                    className="w-full aspect-square rounded-2xl bg-[#eff6f5] flex items-center justify-center p-2 transition-all relative overflow-hidden border border-transparent group-hover:border-primary/30 group-hover:shadow-sm"
                  >
                    <img
                      src={applyCloudinaryTransform(sub.image || "https://cdn-icons-png.flaticon.com/128/2321/2321801.png", "f_auto,q_auto,w_220,dpr_auto")}
                      srcSet={buildCloudinarySrcSet(sub.image || "https://cdn-icons-png.flaticon.com/128/2321/2321801.png", [{ w: 120 }, { w: 220 }])}
                      sizes="(max-width: 640px) 24vw, (max-width: 1024px) 16vw, 130px"
                      alt={sub.name}
                      loading="lazy"
                      className="w-full h-full object-contain group-hover:scale-108 transition-transform duration-300 mix-blend-multiply"
                    />
                  </div>
                  <span className="text-[11px] sm:text-xs font-semibold text-[#3e4152] text-center leading-tight line-clamp-2 px-0.5 group-hover:text-primary transition-colors">
                    {sub.name}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default CategoryShowcase;
