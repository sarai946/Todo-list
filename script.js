/* To-Do front-end with API support and localStorage fallback
   Behavior:
   - Try to use backend API at /api/todos
   - If API is unavailable, fallback to localStorage
*/

document.addEventListener('DOMContentLoaded', () => {
	const form = document.getElementById('todo-form');
	const input = document.getElementById('todo-input');
	const listEl = document.getElementById('todo-list');
	const remainingCount = document.getElementById('remaining-count');
	const clearCompletedBtn = document.getElementById('clear-completed');
	const clearAllBtn = document.getElementById('clear-all');

	let useApi = false;
	let todos = [];

	// Detect API availability
	fetch('/api/todos').then(r => {
		if (r.ok) {
			useApi = true;
			loadFromApi();
		} else {
			useApi = false;
			loadFromLocal();
		}
	}).catch(() => {
		useApi = false;
		loadFromLocal();
	});

	form.addEventListener('submit', (e) => {
		e.preventDefault();
		const text = input.value.trim();
		if (!text) return;
		if (useApi) {
			fetch('/api/todos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })
				.then(r => r.json()).then(() => loadFromApi()).catch(() => { alert('Error: no se pudo añadir via API'); });
		} else {
			todos.push({ id: Date.now().toString(), text, done: false });
			saveLocal();
			render();
		}
		input.value = '';
	});

	clearCompletedBtn.addEventListener('click', () => {
		if (useApi) {
			// delete completed one by one
			fetch('/api/todos').then(r => r.json()).then(list => {
				const completed = list.filter(t => t.done);
				Promise.all(completed.map(t => fetch('/api/todos/' + t.id, { method: 'DELETE' }))).then(() => loadFromApi());
			});
		} else {
			todos = todos.filter(t => !t.done);
			saveLocal();
			render();
		}
	});

	clearAllBtn.addEventListener('click', () => {
		if (!confirm('Borrar todas las tareas?')) return;
		if (useApi) {
			fetch('/api/todos').then(r => r.json()).then(list => {
				Promise.all(list.map(t => fetch('/api/todos/' + t.id, { method: 'DELETE' }))).then(() => loadFromApi());
			});
		} else {
			todos = [];
			saveLocal();
			render();
		}
	});

	// Local storage helpers
	function loadFromLocal() {
		try { todos = JSON.parse(localStorage.getItem('todos') || '[]'); } catch (e) { todos = []; }
		render();
	}
	function saveLocal() { localStorage.setItem('todos', JSON.stringify(todos)); }

	// API helpers
	function loadFromApi() {
		fetch('/api/todos').then(r => r.json()).then(list => { todos = list; render(); }).catch(() => { useApi = false; loadFromLocal(); });
	}
	function updateApi(todo) {
		return fetch('/api/todos/' + todo.id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: todo.text, done: todo.done }) });
	}

	// Render UI
	function render() {
		listEl.innerHTML = '';
		if (!todos || todos.length === 0) {
			listEl.innerHTML = '<li class="empty">No hay tareas — añade la primera</li>';
		}

		todos.forEach(todo => {
			const li = document.createElement('li');
			li.className = 'todo-item';
			if (todo.done) li.classList.add('completed');
			li.dataset.id = todo.id;

			const checkbox = document.createElement('input');
			checkbox.type = 'checkbox';
			checkbox.checked = !!todo.done;
			checkbox.className = 'todo-checkbox';
			checkbox.addEventListener('change', () => {
				todo.done = checkbox.checked;
				if (useApi) { updateApi(todo).then(() => loadFromApi()); } else { saveLocal(); render(); }
			});

			const label = document.createElement('span');
			label.className = 'todo-text';
			label.textContent = todo.text;
			label.title = 'Doble clic para editar';
			label.addEventListener('dblclick', () => startEdit(todo, li));

			const editBtn = document.createElement('button');
			editBtn.className = 'btn edit';
			editBtn.textContent = '✎';
			editBtn.title = 'Editar';
			editBtn.addEventListener('click', () => startEdit(todo, li));

			const delBtn = document.createElement('button');
			delBtn.className = 'btn delete';
			delBtn.textContent = 'X';
			delBtn.title = 'Borrar';
			delBtn.addEventListener('click', () => {
				if (useApi) { fetch('/api/todos/' + todo.id, { method: 'DELETE' }).then(() => loadFromApi()); }
				else { todos = todos.filter(t => t.id !== todo.id); saveLocal(); render(); }
			});

			li.appendChild(checkbox);
			li.appendChild(label);
			li.appendChild(editBtn);
			li.appendChild(delBtn);
			listEl.appendChild(li);
		});

		updateCounts();
	}

	function updateCounts() {
		const remaining = todos.filter(t => !t.done).length;
		remainingCount.textContent = remaining.toString();
	}

	function startEdit(todo, li) {
		const original = todo.text;
		li.innerHTML = '';
		const inputEdit = document.createElement('input');
		inputEdit.type = 'text';
		inputEdit.className = 'edit-input';
		inputEdit.value = original;
		li.appendChild(inputEdit);
		inputEdit.focus();

		function finish(saveEdit) {
			if (saveEdit) {
				const v = inputEdit.value.trim();
				if (v) todo.text = v;
			}
			if (useApi) updateApi(todo).then(() => loadFromApi()).catch(() => { useApi = false; saveLocal(); render(); });
			else { saveLocal(); render(); }
		}

		inputEdit.addEventListener('keydown', (e) => {
			if (e.key === 'Enter') finish(true);
			if (e.key === 'Escape') finish(false);
		});
		inputEdit.addEventListener('blur', () => finish(true));
	}
});
