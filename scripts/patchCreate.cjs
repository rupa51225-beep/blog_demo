const fs = require('fs');
let f = fs.readFileSync('views/posts/create.ejs', 'utf8');

const startMarker = '    function addTag(raw) {';
const endMarker   = "    tagWrap.addEventListener('click', () => tagTextInput.focus());\n  </script>";

const si = f.indexOf(startMarker);
const ei = f.indexOf(endMarker) + endMarker.length;

if (si === -1 || ei <= endMarker.length) {
  console.error('markers not found', { si, ei });
  process.exit(1);
}

const newBlock = [
  '    function setSuggestionState(tagName, used) {',
  "      var sel = '.tag-suggestion-pill[data-tag=\"' + tagName + '\"]';",
  '      var pill = document.querySelector(sel);',
  "      if (pill) pill.classList.toggle('used', used);",
  '    }',
  '',
  '    function addTag(raw) {',
  "      var val = raw.trim().toLowerCase().replace(/[^a-z0-9\\s-]/g,'').replace(/\\s+/g,'-');",
  '      if (!val || tags.includes(val)) return;',
  '      tags.push(val);',
  "      var chip = document.createElement('span');",
  "      chip.className = 'tag-chip';",
  '      chip.dataset.tag = val;',
  "      chip.innerHTML = '#' + val + ' <button type=\"button\" aria-label=\"Remove tag\"><i class=\"bi bi-x\"></i></button>';",
  "      chip.querySelector('button').addEventListener('click', function() {",
  '        tags = tags.filter(function(t){ return t !== val; });',
  '        chip.remove();',
  '        syncHidden();',
  '        setSuggestionState(val, false);',
  '      });',
  '      tagWrap.insertBefore(chip, tagTextInput);',
  '      syncHidden();',
  '      setSuggestionState(val, true);',
  '    }',
  '',
  '    function addSuggestion(pill) {',
  '      addTag(pill.dataset.tag);',
  '    }',
  '',
  "    tagTextInput.addEventListener('keydown', function (e) {",
  "      if (e.key === 'Enter' || e.key === ',') {",
  '        e.preventDefault();',
  '        addTag(this.value);',
  "        this.value = '';",
  "      } else if (e.key === 'Backspace' && this.value === '' && tags.length) {",
  '        var last = tags[tags.length - 1];',
  '        tags.pop();',
  "        var toRemove = tagWrap.querySelector('[data-tag=\"' + last + '\"]');",
  '        if (toRemove) toRemove.remove();',
  '        syncHidden();',
  '        setSuggestionState(last, false);',
  '      }',
  '    });',
  '',
  "    tagTextInput.addEventListener('blur', function () {",
  "      if (this.value.trim()) { addTag(this.value); this.value = ''; }",
  '    });',
  '',
  "    tagWrap.addEventListener('click', function() { tagTextInput.focus(); });",
  '  </script>',
].join('\n');

f = f.substring(0, si) + newBlock + f.substring(ei);
fs.writeFileSync('views/posts/create.ejs', f);
console.log('Patch applied. File length:', f.length);
