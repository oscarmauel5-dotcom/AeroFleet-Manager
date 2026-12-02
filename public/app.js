
const $ = id => document.getElementById(id);

let token = sessionStorage.getItem('aero-token');
let records = [];
let knownAircraft = [];
let profile = {};
let editing = null;
let activeFilter = 'Todos';
let fleetPage = 1;
let autoManufacturer = '';

const states = [
    'Operativo',
    'Mantenimiento',
    'Almacenado'
];

const colors = [
    '#65d99b',
    '#f5cb78',
    '#92b8ef'
];

const fields = [
    'registration',
    'model',
    'seats',
    'status',
    'manufacturer',
    'airline'
];

const manufacturers = [
    'Airbus',
    'Boeing',
    'Embraer',
    'ATR',
    'Bombardier',
    'McDonnell Douglas',
    'Douglas',
    'Lockheed',
    'Fokker',
    'COMAC',
    'Tupolev',
    'Ilyushin',
    'Antonov',
    'Sukhoi',
    'De Havilland Canada',
    'Cessna',
    'Piper',
    'Gulfstream',
    'Dassault'
];


// ==========================================
// FUNCIONES AUXILIARES
// ==========================================

function message(value) {

    $('message').textContent = value;
}

function el(tag, value, className) {

    const element = document.createElement(tag);

    if (value !== undefined) {

        element.textContent = value;
    }

    if (className) {

        element.className = className;
    }

    return element;
}

function button(value, action) {

    const element = el('button', value, 'secondary');

    element.type = 'button';

    element.onclick = action;

    return element;
}


// ==========================================
// CONEXIÓN CON EL SERVIDOR
// ==========================================

async function api(route, method = 'GET', body) {

    const headers = {
        'Content-Type': 'application/json'
    };

    if (token) {

        headers.Authorization = 'Bearer ' + token;
    }

    const response = await fetch('/api' + route, {

        method,

        headers,

        body: body === undefined
            ? undefined
            : JSON.stringify(body)
    });

    const data = await response.json();

    if (!response.ok) {

        if (response.status === 401 && token) {

            logout();
        }

        throw new Error(
            data.error || 'Error de comunicación con el servidor.'
        );
    }

    return data;
}


// ==========================================
// ELIMINAR FOTOGRAFÍA DEL FORMULARIO
// ==========================================

const photoField = $('photo');

if (photoField) {

    const photoLabel = photoField.closest('label');

    if (photoLabel) {

        photoLabel.remove();

    } else {

        photoField.remove();
    }
}


// ==========================================
// LISTA DE FABRICANTES
// ==========================================

$('makers').replaceChildren(

    ...manufacturers.map(name => {

        const option = document.createElement('option');

        option.value = name;

        return option;
    })
);


// ==========================================
// DETECCIÓN AUTOMÁTICA DEL FABRICANTE
// ==========================================

function detectManufacturer(value) {

    const model = String(value || '')
        .trim()
        .toUpperCase();

    const rules = [

        [/^(AIRBUS|A[23])/, 'Airbus'],

        [/^(BOEING|B?7)/, 'Boeing'],

        [/^(EMBRAER|ERJ|E-?1[789])/, 'Embraer'],

        [/^ATR/, 'ATR'],

        [/^(BOMBARDIER|CRJ)/, 'Bombardier'],

        [/^(MCDONNELL|MD-)/, 'McDonnell Douglas'],

        [/^(DOUGLAS|DC-)/, 'Douglas'],

        [/^(LOCKHEED|L-1011)/, 'Lockheed'],

        [/^FOKKER/, 'Fokker'],

        [/^(COMAC|C919|C909|ARJ21)/, 'COMAC'],

        [/^(TUPOLEV|TU-)/, 'Tupolev'],

        [/^(ILYUSHIN|IL-)/, 'Ilyushin'],

        [/^(ANTONOV|AN-)/, 'Antonov'],

        [/^(SUKHOI|SSJ)/, 'Sukhoi'],

        [/^(DE HAVILLAND|DHC-|DASH)/, 'De Havilland Canada'],

        [/^CESSNA/, 'Cessna'],

        [/^PIPER/, 'Piper'],

        [/^GULFSTREAM/, 'Gulfstream'],

        [/^(DASSAULT|FALCON)/, 'Dassault']
    ];

    for (const [pattern, manufacturer] of rules) {

        if (pattern.test(model)) {

            return manufacturer;
        }
    }

    return '';
}

function maker(aircraft) {

    return aircraft.manufacturer ||

        detectManufacturer(aircraft.model) ||

        'Sin clasificar';
}

$('model').addEventListener('input', () => {

    const detected = detectManufacturer(
        $('model').value
    );

    if (

        !$('manufacturer').value ||

        $('manufacturer').value === autoManufacturer

    ) {

        $('manufacturer').value = detected;

        autoManufacturer = detected;
    }
});


// ==========================================
// CONTROL DE SESIÓN
// ==========================================

function show() {

    $('access').hidden = Boolean(token);

    $('dashboard').hidden = !token;

    $('logout').hidden = !token;
    window.dispatchEvent(new Event('aero-session'));
}

function logout() {

    token = null;

    records = [];

    knownAircraft = [];

    profile = {};

    editing = null;

    activeFilter = 'Todos';

    sessionStorage.removeItem('aero-token');

    sessionStorage.removeItem('aero-email');

    $('fleet').replaceChildren();

    $('history').replaceChildren();

    $('airlineList').replaceChildren();

    $('profileForm').hidden = true;

    $('search').value = '';

    $('makerFilter').value = '';

    $('airlineFilter').value = '';

    reset();

    show();
}

$('logout').onclick = () => {

    logout();

    message('Sesión cerrada correctamente.');
};


// ==========================================
// INICIO DE SESIÓN Y REGISTRO
// ==========================================

async function login(register = false) {

    const name = $('signupName').value.trim();

    const email = $('email').value.trim();

    const password = $('password').value;

    if (!email || password.length < 8) {

        message(
            'Introduce un correo válido y una contraseña de al menos 8 caracteres.'
        );

        return;
    }

    try {

        if (register) {

            await api('/auth/register', 'POST', {

                name,

                email,

                password
            });
        }

        const data = await api('/auth/login', 'POST', {

            email,

            password
        });

        token = data.token;

        sessionStorage.setItem('aero-token', token);

        sessionStorage.setItem('aero-email', data.email);

        await init();

        $('login').reset();

        show();

        message(

            register

                ? 'Cuenta creada correctamente.'

                : 'Sesión iniciada correctamente.'
        );

    } catch (error) {

        logout();

        message(error.message);
    }
}

$('login').addEventListener('submit', event => {

    event.preventDefault();

    login(false);
});

$('register').onclick = () => {

    if ($('login').reportValidity()) {

        login(true);
    }
};


// ==========================================
// SALUDO PERSONALIZADO Y RELOJ
// ==========================================

function tick() {

    const now = new Date();

    const hour = now.getHours();

    const greeting = hour < 12

        ? 'Buenos días'

        : hour < 19

        ? 'Buenas tardes'

        : 'Buenas noches';

    $('greeting').textContent =

        greeting + ', ' + (profile.name || 'administrador');

    $('clock').textContent = now.toLocaleString('es-MX', {

        dateStyle: 'full',

        timeStyle: 'medium'
    });
}

setInterval(tick, 1000);


// ==========================================
// PERFIL ADMINISTRATIVO
// ==========================================

function profileUI() {

    $('account').textContent = profile.email || '';

    $('profileName').value = profile.name || '';

    tick();

    const names = [...new Set([

        ...(profile.airlines || []),

        ...records.map(item => item.airline).filter(Boolean)

    ])].sort((a, b) => a.localeCompare(b));

    $('airlines').replaceChildren();

    $('airlineList').replaceChildren();

    for (const name of names) {

        const option = document.createElement('option');

        option.value = name;

        $('airlines').append(option);

        const card = el('article', undefined, 'airline-card');

        const fleet = records.filter(

            aircraft => aircraft.airline === name
        );

        card.append(

            el('strong', name),

            el('p', fleet.length + ' aeronaves')
        );

        $('airlineList').append(card);
    }

    if (!names.length) {

        $('airlineList').append(

            el('p', 'Todavía no tienes aerolíneas registradas.')
        );
    }
}

$('profileButton').onclick = () => {

    $('profileForm').hidden = !$('profileForm').hidden;
};

$('profileForm').addEventListener('submit', async event => {

    event.preventDefault();

    try {

        profile = await api('/profile', 'PUT', {

            name: $('profileName').value.trim()
        });

        profileUI();

        $('profileForm').hidden = true;

        message('Perfil actualizado correctamente.');

    } catch (error) {

        message(error.message);
    }
});


// ==========================================
// ADMINISTRACIÓN DE AEROLÍNEAS
// ==========================================

$('airlineForm').addEventListener('submit', async event => {

    event.preventDefault();

    try {

        profile.airlines = await api('/airlines', 'POST', {

            name: $('airlineName').value.trim()
        });

        $('airlineForm').reset();

        profileUI();

        updateFilters();

        message('Aerolínea registrada correctamente.');

    } catch (error) {

        message(error.message);
    }
});


// ==========================================
// CATÁLOGO INTELIGENTE
// ==========================================

const suggestions = document.createElement('div');

suggestions.id = 'aircraftSuggestions';

suggestions.className = 'aircraft-suggestions';

suggestions.hidden = true;

$('registration').insertAdjacentElement(

    'afterend',

    suggestions
);

function hideSuggestions() {

    suggestions.hidden = true;

    suggestions.replaceChildren();
}

async function loadCatalog() {

    if (!token) {

        knownAircraft = [];

        return;
    }

    const currentToken = token;

    try {

        const data = await api('/catalog');

        if (token === currentToken) {

            knownAircraft = Array.isArray(data) ? data : [];
        }

    } catch (error) {

        console.error('Error de catálogo:', error.message);
    }
}


// ==========================================
// SELECCIONAR AERONAVE CONOCIDA
// ==========================================

function selectKnownAircraft(aircraft) {

    const existing = records.find(

        item => item.registration === aircraft.registration
    );

    if (existing) {

        editAircraft(existing);

        message(
            'Aeronave existente. Modo edición activado.'
        );

        return;
    }

    editing = null;

    $('registration').value = aircraft.registration;

    $('model').value = aircraft.model || '';

    $('manufacturer').value =

        aircraft.manufacturer ||

        detectManufacturer(aircraft.model);

    autoManufacturer = $('manufacturer').value;

    $('airline').value = aircraft.airline || '';

    $('seats').value = aircraft.seats ?? 0;

    $('status').value = 'Operativo';

    $('formtitle').textContent = 'Registrar aeronave';

    $('save').textContent = 'Agregar aeronave';

    $('cancel').hidden = true;

    hideSuggestions();

    message('Datos recuperados del catálogo.');
}


// ==========================================
// BUSCAR MATRÍCULAS EN TIEMPO REAL
// ==========================================

function searchRegistration() {

    const query = $('registration').value

        .trim()

        .toUpperCase();

    $('registration').value = query;

    hideSuggestions();

    const normalized = query.replace(/-/g, '');

    const mexican = /^(XA|XB|XC)/.test(normalized);

    const minimum = mexican ? 3 : 2;

    if (normalized.length < minimum) {

        return;
    }

    const combined = new Map();

    for (const aircraft of knownAircraft) {

        combined.set(aircraft.registration, aircraft);
    }

    for (const aircraft of records) {

        combined.set(aircraft.registration, aircraft);
    }

    const matches = [...combined.values()]

        .filter(aircraft =>

            aircraft.registration

                .replace(/-/g, '')

                .startsWith(normalized)
        )

        .sort((a, b) =>

            a.registration.localeCompare(b.registration)
        )

        .slice(0, 8);

    if (!matches.length) {

        return;
    }

    suggestions.hidden = false;

    suggestions.append(

        el(
            'small',
            'AERONAVES CONOCIDAS',
            'suggestion-heading'
        )
    );

    for (const aircraft of matches) {

        const option = document.createElement('button');

        option.type = 'button';

        option.className = 'aircraft-suggestion';

        const exists = records.some(

            item => item.registration === aircraft.registration
        );

        option.append(

            el('strong', '✈ ' + aircraft.registration),

            el('span', [

                aircraft.model,

                aircraft.airline,

                aircraft.seats + ' asientos'

            ].filter(Boolean).join(' · ')),

            el(

                'small',

                exists

                    ? 'Registrada · Editar aeronave'

                    : 'Disponible · Recuperar datos'
            )
        );

        option.onclick = () => {

            selectKnownAircraft(aircraft);
        };

        suggestions.append(option);
    }
}

$('registration').addEventListener(

    'input',

    searchRegistration
);

$('registration').addEventListener(

    'focus',

    searchRegistration
);

$('registration').addEventListener('keydown', event => {

    if (event.key === 'Escape') {

        hideSuggestions();
    }
});

document.addEventListener('click', event => {

    if (

        event.target !== $('registration') &&

        !suggestions.contains(event.target)

    ) {

        hideSuggestions();
    }
});


// ==========================================
// RESTABLECER FORMULARIO
// ==========================================

function reset() {

    editing = null;

    autoManufacturer = '';

    $('aircraft').reset();

    $('formtitle').textContent = 'Registrar aeronave';

    $('save').textContent = 'Agregar aeronave';

    $('cancel').hidden = true;

    hideSuggestions();
}

$('cancel').onclick = reset;


// ==========================================
// EDITAR AERONAVE
// ==========================================

function editAircraft(aircraft) {

    location.hash = '/fleet';
    editing = aircraft._id;

    for (const field of fields) {

        $(field).value = aircraft[field] ?? '';
    }

    $('manufacturer').value =

        aircraft.manufacturer ||

        detectManufacturer(aircraft.model);

    autoManufacturer = $('manufacturer').value;

    $('formtitle').textContent = 'Editar aeronave';

    $('save').textContent = 'Guardar cambios';

    $('cancel').hidden = false;

    hideSuggestions();

    $('aircraft').scrollIntoView({

        behavior: 'smooth',

        block: 'center'
    });
}


// ==========================================
// REGISTRAR O ACTUALIZAR AERONAVE
// ==========================================

$('aircraft').addEventListener('submit', async event => {

    event.preventDefault();

    hideSuggestions();

    const data = {};

    for (const field of fields) {

        data[field] = $(field).value;
    }

    data.registration = data.registration

        .trim()

        .toUpperCase();

    data.model = data.model.trim();

    data.seats = Number(data.seats);

    data.manufacturer =

        data.manufacturer.trim() ||

        detectManufacturer(data.model);

    data.airline = data.airline.trim();

    const duplicate = records.find(

        aircraft =>

            aircraft.registration === data.registration &&

            aircraft._id !== editing
    );

    if (duplicate) {

        message(
            'Esta matrícula ya existe en tu inventario.'
        );

        return;
    }

    try {

        const wasEditing = Boolean(editing);

        if (editing) {

            await api(

                '/aircraft/' + editing,

                'PUT',

                data
            );

        } else {

            await api('/aircraft', 'POST', data);
        }

        reset();

        await load();

        message(

            wasEditing

                ? 'Aeronave actualizada correctamente.'

                : 'Aeronave registrada correctamente.'
        );

    } catch (error) {

        message(error.message);
    }
});


// ==========================================
// ELIMINAR AERONAVE
// ==========================================

async function deleteAircraft(aircraft) {

    const confirmed = confirm(

        '¿Eliminar la aeronave ' +

        aircraft.registration +

        ' del inventario? Sus datos permanecerán en el catálogo.'
    );

    if (!confirmed) {

        return;
    }

    try {

        await api(

            '/aircraft/' + aircraft._id,

            'DELETE'
        );

        if (editing === aircraft._id) {

            reset();
        }

        await load();

        message(
            'Aeronave eliminada. Datos conservados en el catálogo.'
        );

    } catch (error) {

        message(error.message);
    }
}


// ==========================================
// ESTADÍSTICAS DE FLOTA
// ==========================================

function statistics() {

    const total = records.length;

    const operational = records.filter(

        aircraft => aircraft.status === 'Operativo'
    ).length;

    const maintenance = records.filter(

        aircraft => aircraft.status === 'Mantenimiento'
    ).length;

    const stored = records.filter(

        aircraft => aircraft.status === 'Almacenado'
    ).length;

    const capacity = records.reduce(

        (sum, aircraft) => sum + Number(aircraft.seats || 0),

        0
    );

    const availability = total

        ? Math.round(operational / total * 100)

        : 0;

    $('total').textContent = total;

    $('operational').textContent = operational;

    $('maintenance').textContent = maintenance;

    $('stored').textContent = stored;

    $('capacity').textContent = capacity.toLocaleString('es-MX');

    $('availability').textContent = availability + '%';

    $('distribution').replaceChildren();

    const counts = [

        operational,

        maintenance,

        stored
    ];

    counts.forEach((count, index) => {

        if (!count) {

            return;
        }

        const segment = document.createElement('div');

        segment.style.backgroundColor = colors[index];

        segment.style.width = count / total * 100 + '%';

        segment.style.height = '100%';

        segment.title = states[index] + ': ' + count;

        $('distribution').append(segment);
    });

    $('legend').textContent =

        'Operativos: ' + operational +

        ' · Mantenimiento: ' + maintenance +

        ' · Almacenados: ' + stored;
}


// ==========================================
// FILTROS DEL INVENTARIO
// ==========================================

function setOptions(id, values, firstLabel) {

    const select = $(id);

    const previous = select.value;

    select.replaceChildren();

    const first = document.createElement('option');

    first.value = '';

    first.textContent = firstLabel;

    select.append(first);

    for (const value of values) {

        const option = document.createElement('option');

        option.value = value;

        option.textContent = value;

        select.append(option);
    }

    if (values.includes(previous)) {

        select.value = previous;
    }
}

function updateFilters() {

    const makers = [...new Set(

        records.map(maker)

    )].sort();

    const airlines = [...new Set([

        ...(profile.airlines || []),

        ...records.map(item => item.airline).filter(Boolean)

    ])].sort();

    setOptions('makerFilter', makers, 'Todos');

    setOptions('airlineFilter', airlines, 'Todas');
}


// ==========================================
// CREAR TARJETA DE AERONAVE
// ==========================================

function createAircraftRow(aircraft) {

    const row = el('article', undefined, 'aircraft-row');

    row.style.border = '1px solid #39516b';

    row.style.borderRadius = '12px';

    row.style.padding = '16px';

    row.style.marginBottom = '12px';

    const stateIndex = states.indexOf(aircraft.status);

    row.style.borderLeft =

        '4px solid ' + (colors[stateIndex] || '#ffffff');

    const info = el('div');

    info.append(

        el('h3', aircraft.model),

        el(

            'p',

            aircraft.registration +

            ' · ' +

            aircraft.seats +

            ' asientos'
        ),

        el(

            'p',

            maker(aircraft) +

            ' · ' +

            (aircraft.airline || 'Sin aerolínea')
        )
    );

    if (aircraft.createdAt) {

        info.append(

            el(

                'small',

                'Registrada: ' +

                new Date(aircraft.createdAt)

                    .toLocaleDateString('es-MX')
            )
        );
    }

    const status = el('p', aircraft.status);

    status.style.color = colors[stateIndex] || '#ffffff';

    status.style.fontWeight = 'bold';

    const actions = el('div', undefined, 'aircraft-actions');

    actions.style.display = 'flex';

    actions.style.flexWrap = 'wrap';

    actions.style.gap = '8px';

    actions.append(

        button('Editar', () => editAircraft(aircraft)),

        button('Eliminar', () => deleteAircraft(aircraft))
    );

    row.append(info, status, actions);

    return row;
}


// ==========================================
// MOSTRAR INVENTARIO
// ==========================================

function render() {

    const fleet = $('fleet');

    fleet.replaceChildren();

    const tabs = el('div', undefined, 'fleet-tabs');

    tabs.style.display = 'flex';

    tabs.style.flexWrap = 'wrap';

    tabs.style.gap = '8px';

    tabs.style.margin = '15px 0';

    for (const state of ['Todos', ...states]) {

        const count = state === 'Todos'

            ? records.length

            : records.filter(

                item => item.status === state

            ).length;

        const tab = button(

            state + ' (' + count + ')',

            () => {

                activeFilter = state;
                fleetPage = 1;

                render();
            }
        );

        if (activeFilter === state) {

            tab.style.border = '2px solid #62e3d5';

            tab.style.color = '#62e3d5';
        }

        tabs.append(tab);
    }

    fleet.append(tabs);

    const query = $('search').value

        .trim()

        .toLowerCase();

    const makerFilter = $('makerFilter').value;

    const airlineFilter = $('airlineFilter').value;

    const sort = $('sort').value;

    const filtered = records.filter(aircraft => {

        const text = [

            aircraft.registration,

            aircraft.model,

            aircraft.airline,

            maker(aircraft)

        ].join(' ').toLowerCase();

        return (

            (!query || text.includes(query)) &&

            (activeFilter === 'Todos' ||

                aircraft.status === activeFilter) &&

            (!makerFilter ||

                maker(aircraft) === makerFilter) &&

            (!airlineFilter ||

                aircraft.airline === airlineFilter)
        );
    });

    if (sort === 'model') {

        filtered.sort((a, b) =>

            a.model.localeCompare(b.model)
        );

    } else if (sort === 'registration') {

        filtered.sort((a, b) =>

            a.registration.localeCompare(b.registration)
        );

    } else {

        filtered.sort((a, b) =>

            new Date(b.createdAt || 0) -

            new Date(a.createdAt || 0)
        );
    }

    fleet.append(

        el(

            'p',

            'Mostrando ' + filtered.length +

            ' de ' + records.length + ' aeronaves.'
        )
    );

    if (!filtered.length) {

        fleet.append(

            el('p', 'No se encontraron aeronaves.')
        );

        return;
    }

    const pages = Math.max(1, Math.ceil(filtered.length / 20));
    fleetPage = Math.min(fleetPage, pages);
    for (const aircraft of filtered.slice((fleetPage-1)*20, fleetPage*20)) fleet.append(createAircraftRow(aircraft));
    const pager = el('div', undefined, 'fleet-tabs');
    const prev = button('Anterior', () => {fleetPage--; render();});
    const next = button('Siguiente', () => {fleetPage++; render();});
    prev.disabled = fleetPage <= 1; next.disabled = fleetPage >= pages;
    pager.append(prev, el('span', ` Página ${fleetPage} de ${pages} `), next); fleet.append(pager);
}

for (const id of [

    'search',

    'makerFilter',

    'airlineFilter',

    'sort'

]) {

    $(id).addEventListener('input', () => {fleetPage=1;render();});

    $(id).addEventListener('change', () => {fleetPage=1;render();});
}


// ==========================================
// HISTORIAL ADMINISTRATIVO
// ==========================================

async function loadHistory() {

    const history = await api('/history');

    $('history').replaceChildren();

    if (!history.length) {

        $('history').append(

            el('p', 'Todavía no hay modificaciones registradas.')
        );

        return;
    }

    for (const entry of history) {

        const item = el('article', undefined, 'history-item');

        item.append(

            el(

                'strong',

                entry.action + ' · ' + entry.registration
            ),

            el('p', entry.details || ''),

            el(

                'small',

                new Date(entry.createdAt)

                    .toLocaleString('es-MX')
            )
        );

        $('history').append(item);
    }
}


// ==========================================
// EXPORTAR INVENTARIO CSV
// ==========================================

function csvValue(value) {

    let text = String(value ?? '');

    if (/^[=+\-@\t\r]/.test(text)) {

        text = "'" + text;
    }

    return '"' + text.replace(/"/g, '""') + '"';
}

$('export').onclick = () => {

    const rows = [

        [

            'Matricula',

            'Modelo',

            'Fabricante',

            'Aerolinea',

            'Asientos',

            'Estado'
        ],

        ...records.map(aircraft => [

            aircraft.registration,

            aircraft.model,

            maker(aircraft),

            aircraft.airline || '',

            aircraft.seats,

            aircraft.status
        ])
    ];

    const csv = '\uFEFF' + rows

        .map(row => row.map(csvValue).join(','))

        .join('\r\n');

    const blob = new Blob([csv], {

        type: 'text/csv;charset=utf-8;'
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;

    link.download = 'AeroFleet-Inventario.csv';

    document.body.append(link);

    link.click();

    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    message('Inventario exportado correctamente.');
};


// ==========================================
// CARGAR DATOS DEL SISTEMA
// ==========================================

async function load() {

    records = await api('/aircraft');

    statistics();

    updateFilters();

    profileUI();

    render();

    await Promise.all([

        loadHistory(),

        loadCatalog()
    ]);
}

async function init() {

    profile = await api('/profile');
    window.dispatchEvent(new Event('aero-session'));
    $('roleLabel').textContent = profile.role === 'admin' ? 'Administrador del sistema' : 'Usuario de flota';

    await load();
}


// ==========================================
// INICIAR AEROFLEET MANAGER
// ==========================================

reset();

show();

tick();

if (token) {

    init()

        .then(() => {

            show();
        })

        .catch(error => {

            logout();

            message(error.message);
        });
}

// ==========================================
// PERSONALIZACIÓN Y MANTENIMIENTO
// ==========================================

(() => {

    const dashboard = $('dashboard');

    // PERSONALIZACIÓN DE COLORES

    const colorPanel = el('div', undefined, 'custom-color');

    const colorLabel = el('label', 'Color de las letras');

    const colorPicker = document.createElement('input');

    colorPicker.type = 'color';

    colorPicker.value = '#ffffff';

    function applyColor(color) {

        dashboard.style.setProperty('--custom-text', color);

        colorPicker.value = color;
    }

    function accountKey(name) {

        const email = sessionStorage.getItem('aero-email');

        return email
            ? 'aerofleet-' + name + '-' + email
            : null;
    }

    colorPicker.addEventListener('input', () => {

        applyColor(colorPicker.value);

        const key = accountKey('color');

        if (key) {

            localStorage.setItem(key, colorPicker.value);
        }
    });

    const resetColor = button('Restablecer color', () => {

        applyColor('#ffffff');

        const key = accountKey('color');

        if (key) {

            localStorage.removeItem(key);
        }
    });

    colorLabel.append(colorPicker);

    colorPanel.append(colorLabel, resetColor);

    dashboard.querySelector('.admin-welcome').append(colorPanel);


    // PANEL DE MANTENIMIENTO

    const maintenancePanel = el('section', undefined, 'panel');

    maintenancePanel.append(

        el('h2', 'Control de mantenimiento'),

        el('p', 'Programa recordatorios para tus aeronaves.')
    );

    const maintenanceForm = document.createElement('form');

    const aircraftLabel = el('label', 'Seleccionar aeronave');

    const aircraftSelect = document.createElement('select');

    aircraftSelect.required = true;

    aircraftLabel.append(aircraftSelect);

    const hoursLabel = el('label', 'Horas restantes');

    const hoursInput = document.createElement('input');

    hoursInput.type = 'number';

    hoursInput.min = '1';

    hoursInput.max = '100000';

    hoursInput.required = true;

    hoursInput.placeholder = 'Ej. 120';

    hoursLabel.append(hoursInput);

    const saveReminder = el('button', 'Programar mantenimiento');

    saveReminder.type = 'submit';

    maintenanceForm.append(

        aircraftLabel,

        hoursLabel,

        saveReminder
    );

    const reminderList = el('div');

    maintenancePanel.append(

        maintenanceForm,

        reminderList
    );

    const statsPanel = dashboard.querySelector('.admin-stats');

    statsPanel.insertAdjacentElement('afterend', maintenancePanel);


    // ALMACENAMIENTO DE RECORDATORIOS

    function getReminders() {

        const key = accountKey('maintenance');

        if (!key) {

            return {};
        }

        try {

            return JSON.parse(localStorage.getItem(key) || '{}');

        } catch {

            return {};
        }
    }

    function saveReminders(data) {

        const key = accountKey('maintenance');

        if (key) {

            localStorage.setItem(key, JSON.stringify(data));
        }
    }


    // PROGRAMAR MANTENIMIENTO

    maintenanceForm.addEventListener('submit', event => {

        event.preventDefault();

        if (!token) {

            return;
        }

        const aircraft = records.find(

            item => item._id === aircraftSelect.value
        );

        const hours = Number(hoursInput.value);

        if (!aircraft || !Number.isInteger(hours) ||

            hours < 1 || hours > 100000) {

            message('Selecciona una aeronave y horas válidas.');

            return;
        }

        const reminders = getReminders();

        reminders[aircraft._id] = {

            deadline: Date.now() + hours * 3600000
        };

        saveReminders(reminders);

        hoursInput.value = '';

        renderReminders();

        message(

            'Mantenimiento programado para ' +

            aircraft.registration
        );
    });


    // MOSTRAR HORAS RESTANTES

    function renderReminders() {

        reminderList.replaceChildren();

        const reminders = getReminders();

        const entries = records

            .filter(aircraft => reminders[aircraft._id])

            .sort((a, b) =>

                reminders[a._id].deadline -

                reminders[b._id].deadline
            );

        if (!entries.length) {

            reminderList.append(

                el('p', 'No hay mantenimientos programados.')
            );

            return;
        }

        for (const aircraft of entries) {

            const deadline = reminders[aircraft._id].deadline;

            const remaining = Math.max(0, deadline - Date.now());

            const hours = Math.floor(remaining / 3600000);

            const minutes = Math.floor(

                remaining % 3600000 / 60000
            );

            let status = 'Mantenimiento programado';

            let cssClass = '';

            let color = '#65d99b';

            if (remaining === 0) {

                status = 'MANTENIMIENTO VENCIDO';

                cssClass = 'critical';

                color = '#ff6464';

            } else if (remaining < 3600000) {

                status = 'MANTENIMIENTO URGENTE';

                cssClass = 'critical';

                color = '#ff6464';

            } else if (remaining <= 86400000) {

                status = 'Mantenimiento próximo';

                cssClass = 'warning';

                color = '#f5cb78';
            }

            const card = el(

                'article',

                undefined,

                'maintenance-reminder ' + cssClass
            );

            const countdown = el(

                'div',

                hours + ' h ' + minutes + ' min',

                'maintenance-countdown'
            );

            countdown.style.color = color;

            const alert = el('strong', status);

            alert.style.color = color;

            card.append(

                el('strong', aircraft.model),

                el('p', aircraft.registration),

                alert,

                countdown,

                el(

                    'p',

                    'Fecha programada: ' +

                    new Date(deadline).toLocaleString('es-MX')
                )
            );

            const complete = button('Mantenimiento realizado', () => {

                if (!confirm('¿Confirmar mantenimiento realizado?')) {

                    return;
                }

                const updated = getReminders();

                delete updated[aircraft._id];

                saveReminders(updated);

                renderReminders();

                message(

                    'Mantenimiento completado: ' +

                    aircraft.registration
                );
            });

            const cancelReminder = button('Cancelar recordatorio', () => {

                const updated = getReminders();

                delete updated[aircraft._id];

                saveReminders(updated);

                renderReminders();
            });

            card.append(complete, cancelReminder);

            reminderList.append(card);
        }
    }


    // ACTUALIZAR LISTA DE AERONAVES

    function refreshMaintenance() {

        const previous = aircraftSelect.value;

        aircraftSelect.replaceChildren();

        const placeholder = document.createElement('option');

        placeholder.value = '';

        placeholder.textContent = 'Selecciona una aeronave';

        aircraftSelect.append(placeholder);

        for (const aircraft of records) {

            const option = document.createElement('option');

            option.value = aircraft._id;

            option.textContent =

                aircraft.registration + ' - ' + aircraft.model;

            aircraftSelect.append(option);
        }

        if (records.some(item => item._id === previous)) {

            aircraftSelect.value = previous;
        }

        const key = accountKey('color');

        applyColor(

            key ? localStorage.getItem(key) || '#ffffff' : '#ffffff'
        );

        renderReminders();
    }


    // SINCRONIZAR CON EL INVENTARIO EXISTENTE

    let previousRecords = null;

    let previousAccount = null;

    setInterval(() => {

        const account = accountKey('maintenance');

        if (!token) {

            previousRecords = null;

            previousAccount = null;

            reminderList.replaceChildren();

            aircraftSelect.replaceChildren();

            hoursInput.value = '';

            return;
        }

        if (

            records !== previousRecords ||

            account !== previousAccount

        ) {

            previousRecords = records;

            previousAccount = account;

            refreshMaintenance();
        }

    }, 1000);


    // ACTUALIZAR CUENTA REGRESIVA

    setInterval(() => {

        if (token) {

            renderReminders();
        }

    }, 60000);

    refreshMaintenance();

})();
// ==========================================
// BOTÓN PARA BORRAR HISTORIAL
// ==========================================

(() => {

    const clearHistory = document.createElement('button');

    clearHistory.type = 'button';

    clearHistory.id = 'clearHistory';

    clearHistory.textContent = 'Borrar historial';

    clearHistory.className = 'secondary danger-button';

    $('history').insertAdjacentElement(

        'beforebegin',

        clearHistory
    );

    clearHistory.onclick = async () => {

        if (!token) {

            return;
        }

        const confirmed = confirm(

            '¿Deseas borrar todo el historial de modificaciones?\n\n' +

            'Esta acción es irreversible, pero no eliminará tus aeronaves.'
        );

        if (!confirmed) {

            return;
        }

        clearHistory.disabled = true;

        try {

            const result = await api('/history', 'DELETE');

            await loadHistory();

            message(

                'Historial eliminado: ' +

                result.deleted +

                ' registros borrados.'
            );

        } catch (error) {

            message(error.message);

        } finally {

            clearHistory.disabled = false;
        }
    };

})();
// LISTA PERMANENTE DE FABRICANTES

const originalUpdateFilters = updateFilters;

updateFilters = function () {

    originalUpdateFilters();

    const select = document.getElementById('makerFilter');

    const selected = select.value;

    const allManufacturers = [...new Set([
        ...manufacturers,
        ...records.map(aircraft => maker(aircraft))
    ])].sort((a, b) => a.localeCompare(b));

    select.replaceChildren(new Option('Todos', ''));

    allManufacturers.forEach(name => {
        select.add(new Option(name, name));
    });

    select.value = selected;
};

updateFilters();
// MENÚ DESPLEGABLE DE AEROLÍNEAS

(() => {

    const oldInput = $('airline');

    const select = document.createElement('select');

    select.id = 'airline';

    oldInput.replaceWith(select);

    function updateAirlineMenu() {

        const selected = select.value;

        const names = [...new Set([
            'BIENESTAIR',
            'RosasWings',
            ...(profile.airlines || []),
            ...records.map(a => a.airline),
            selected
        ])].filter(Boolean).sort();

        select.replaceChildren(
            new Option('Seleccionar aerolínea', '')
        );

        names.forEach(name => {
            select.add(new Option(name, name));
        });

        select.value = selected;
    }

    const originalProfileUI = profileUI;

    profileUI = function () {

        originalProfileUI();

        updateAirlineMenu();
    };

    updateAirlineMenu();

})();
