// utils.js – shared helper functions for the frontend

/**
 * Perform a fetch request with standardized error handling.
 * Returns parsed JSON on success, throws an Error with status and body on failure.
 */
window.fetchWithErrorHandling = async function(url, options = {}) {
    try {
        const response = await fetch(url, options);
        if (!response.ok) {
            let errorBody;
            try {
                errorBody = await response.text();
            } catch (_) {
                errorBody = '';
            }
            throw new Error(`HTTP ${response.status}: ${errorBody || response.statusText}`);
        }
        return await response.json();
    } catch (err) {
        console.error('Network request failed:', err);
        throw err;
    }
};

/** Simple alert wrapper that can be swapped for a toast library later */
window.showAlert = function(message, type = 'info') {
    alert(message);
};
