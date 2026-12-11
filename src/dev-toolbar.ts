import { defineToolbarApp } from 'astro/toolbar';
import { textEl } from './toolbar/dom.js';
import type { NodeAssessment } from '@casoon/structured-data-wasm';
import type * as WebChecks from '@casoon/structured-data-wasm';
import { collectWarnings, retiredFeatureNote } from './toolbar/checks.js';
import { flattenItems, nodeFindings } from './utils/assessment.js';
import { renderGooglePreview } from './toolbar/preview.js';
import { styles } from './toolbar/styles.js';

/**
 * web-checks (the rules for Google's rich results) as WebAssembly. Loaded the first time the app
 * opens, not with the page; `undefined` when it can't be loaded.
 */
let webChecks: Promise<typeof WebChecks | undefined> | undefined;
const loadWebChecks = () => (webChecks ??= (async () => {
  try {
    const [checks, wasm] = await Promise.all([
      import('@casoon/structured-data-wasm'),
      import('@casoon/structured-data-wasm/structured_data_wasm_bg.wasm?url'),
    ]);
    await checks.default({ module_or_path: wasm.default });
    return checks;
  } catch (error) {
    console.warn('[astro-structured-data] Could not load the web-checks WebAssembly; the Dev Toolbar shows only its own checks.', error);
    return undefined;
  }
})());

export default defineToolbarApp({
  init(canvas, app) {
    // Inject stylesheet
    const styleElement = document.createElement('style');
    styleElement.textContent = styles;
    canvas.appendChild(styleElement);

    // Main UI container
    const container = document.createElement('div');
    container.className = 'asd-container';
    canvas.appendChild(container);

    const render = (checks: typeof WebChecks | undefined) => {
      container.innerHTML = `
        <h3 class="asd-header">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="5" r="3"></circle>
            <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>
            <path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"></path>
          </svg>
          Structured Data Generator
        </h3>
        <div id="asd-list"></div>
      `;

      const listContainer = container.querySelector('#asd-list') as HTMLDivElement;

      // Extract JSON-LD scripts from host document
      const scripts = document.querySelectorAll('script[type="application/ld+json"]');

      if (scripts.length === 0) {
        listContainer.innerHTML = `
          <div class="asd-empty-state">
            No Structured Data (JSON-LD) found on this page.
            <div style="margin-top: 10px; font-size: 0.8rem; color: #64748b;">
              Add components like &lt;ArticleSchema /&gt; or &lt;FAQSchema /&gt; to generate structured data.
            </div>
          </div>
        `;
        return;
      }

      // The rules for Google's rich results come from web-checks.
      const page = checks?.assess([...scripts].map((script) => script.textContent ?? ''));
      if (!checks) {
        const note = document.createElement('div');
        note.className = 'asd-status-neutral';
        note.style.marginBottom = '8px';
        note.textContent = "The web-checks rules could not be loaded (see the browser console); only the toolbar's own checks run.";
        listContainer.appendChild(note);
      }

      const createCard = (data: any, label: string, isGraphMember = false, node?: NodeAssessment) => {
        const card = document.createElement('div');
        card.className = 'asd-card';

        const cardHeader = document.createElement('div');
        cardHeader.className = 'asd-card-header';

        const typeBadge = document.createElement('span');
        typeBadge.className = 'asd-type-badge';
        typeBadge.innerText = [].concat(data['@type'] ?? 'Unknown').join(', ');
        cardHeader.appendChild(typeBadge);

        // Warnings and Validations
        const findings = node ? nodeFindings(node) : undefined;
        const warnings = [
          ...collectWarnings(data, isGraphMember),
          ...(findings ? [...findings.required, ...findings.recommended, ...findings.vocab].map((finding) => finding.message) : []),
        ];

        const statusIndicator = document.createElement('div');
        if (!node?.assessments.length) {
          statusIndicator.className = 'asd-status-neutral';
          statusIndicator.textContent = 'Not checked';
        } else if (warnings.length > 0) {
          statusIndicator.className = 'asd-status-warning';
          statusIndicator.innerHTML = `⚠️ ${warnings.length} warning${warnings.length > 1 ? 's' : ''}`;
        } else {
          statusIndicator.className = 'asd-status-success';
          statusIndicator.innerHTML = `✓ Valid`;
        }
        cardHeader.appendChild(statusIndicator);
        card.appendChild(cardHeader);

        // Subtitle/index label
        const subLabel = document.createElement('div');
        subLabel.style.fontSize = '0.75rem';
        subLabel.style.color = '#64748b';
        subLabel.style.marginBottom = '8px';
        subLabel.innerText = label;
        card.insertBefore(subLabel, cardHeader.nextSibling);

        const retiredNote = retiredFeatureNote(data);
        if (retiredNote) {
          const retired = document.createElement('div');
          retired.className = 'asd-status-neutral';
          retired.style.marginBottom = '8px';
          retired.innerText = retiredNote;
          card.appendChild(retired);
        }

        // Render warning list if any
        if (warnings.length > 0) {
          const warningList = document.createElement('ul');
          warningList.className = 'asd-warning-list';
          warnings.forEach(warning => {
            const li = document.createElement('li');
            li.innerText = warning;
            warningList.appendChild(li);
          });
          card.appendChild(warningList);
        }

        // Render Google Preview
        const previewEl = renderGooglePreview(data);
        if (previewEl) {
          card.appendChild(previewEl);
        }

        // Actions container
        const actionBar = document.createElement('div');
        actionBar.className = 'asd-action-bar';

        // Add Copy button
        const copyBtn = document.createElement('button');
        copyBtn.className = 'asd-btn asd-btn-copy';
        copyBtn.innerText = '📋 Copy JSON-LD';
        copyBtn.onclick = () => {
          navigator.clipboard.writeText(JSON.stringify(data, null, 2)).then(() => {
            const originalText = copyBtn.innerText;
            copyBtn.innerText = '✓ Copied!';
            setTimeout(() => {
              copyBtn.innerText = originalText;
            }, 2000);
          }).catch(err => {
            console.error('Failed to copy text: ', err);
          });
        };

        // Add validator button
        const testBtn = document.createElement('button');
        testBtn.className = 'asd-btn asd-btn-test';
        testBtn.innerText = '🔍 Test on Schema.org';
        testBtn.onclick = () => {
          window.open('https://validator.schema.org/', '_blank');
        };

        // Add toggle button for raw view
        const toggleBtn = document.createElement('button');
        toggleBtn.className = 'asd-btn';
        toggleBtn.innerText = 'Show JSON-LD Raw';

        const rawView = document.createElement('pre');
        rawView.className = 'asd-raw-view';
        rawView.innerText = JSON.stringify(data, null, 2);

        toggleBtn.onclick = () => {
          const isVisible = rawView.style.display === 'block';
          rawView.style.display = isVisible ? 'none' : 'block';
          toggleBtn.innerText = isVisible ? 'Show JSON-LD Raw' : 'Hide JSON-LD Raw';
        };

        actionBar.appendChild(copyBtn);
        actionBar.appendChild(testBtn);
        actionBar.appendChild(toggleBtn);
        
        card.appendChild(actionBar);
        card.appendChild(rawView);
        listContainer.appendChild(card);
      };

      scripts.forEach((script, index) => {
        let data: any;
        try {
          data = JSON.parse(script.textContent ?? '');
        } catch {
          data = undefined;
        }
        if (data !== undefined) {
          // Rendering errors are bugs of the panel, not invalid JSON — let them surface as such.
          // Nulls carry no data and get no card; web-checks numbers its nodes the same way.
          if (data === null) return;
          const nodes = page?.blocks[index]?.nodes;
          const isGraph = Array.isArray(data['@graph']);
          flattenItems(data).forEach((item, idx) => {
            const label = isGraph
              ? `Script #${index + 1} (Graph Item #${idx + 1})`
              : Array.isArray(data) ? `Script #${index + 1} (Item #${idx + 1})` : `Script #${index + 1}`;
            createCard(item, label, isGraph, nodes?.[idx]);
          });
        } else {
          const errorCard = document.createElement('div');
          errorCard.className = 'asd-card';
          errorCard.style.borderColor = '#ef4444';
          errorCard.innerHTML = `
            <div class="asd-card-header">
              <span class="asd-type-badge" style="background:#ef4444;">Invalid JSON</span>
              <div class="asd-status-error">❌ Parse Error</div>
            </div>
            <div style="color:#ef4444; font-size:0.875rem; margin-top:8px;">
              Failed to parse script tag content. Make sure it contains valid JSON.
            </div>
          `;
          const rawSource = textEl('pre', '', script.textContent ?? '');
          rawSource.style.cssText = 'background:#090d16; padding:8px; border-radius:4px; font-size:0.75rem; overflow-x:auto; margin-top:8px; color:#f87171;';
          errorCard.appendChild(rawSource);
          listContainer.appendChild(errorCard);
        }
      });
    };

    // Listen to toolbar toggle state
    app.onToggled(({ state }) => {
      if (state) {
        loadWebChecks().then(render);
      }
    });
  },
});
