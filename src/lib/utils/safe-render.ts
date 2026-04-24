/**
 * Safely renders a value that might be a React child, string, number, or object.
 * Prevents "Objects are not valid as a React child" crashes.
 */
export const safeRender = (val: any): string => {
  if (val === null || val === undefined) return "";
  
  if (typeof val === "object") {
    // If it's a date object
    if (val instanceof Date) return val.toLocaleDateString();
    
    // If it's an array, join it
    if (Array.isArray(val)) return val.map(v => safeRender(v)).join(", ");
    
    // Try common name properties
    const name = val.name || val.topic_name || val.category_name || val.title || val.display_name || val.username || val.email;
    if (name && typeof name !== 'object') return String(name);
    
    // If it has a slug
    if (val.slug && typeof val.slug !== 'object') return String(val.slug);
    
    // Fallback to ID or type
    if (val.id) return `ID: ${val.id}`;
    
    return "Data Object";
  }
  
  return String(val);
};
