
require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const path = require('path');

const app = express();
const secret = process.env.JWT_SECRET;

app.use(cors({
    origin: process.env.CORS_ORIGIN || false
}));

app.use(express.json({ limit: '32kb' }));

app.use(express.static(path.join(__dirname, 'public')));


// ==========================================
// USUARIOS
// ==========================================

const User = mongoose.model('User', new mongoose.Schema({

    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    disabled: { type: Boolean, default: false },
    name: {
        type: String,
        default: ''
    },

    airlines: {
        type: [String],
        default: []
    },

    email: {
        type: String,
        required: true,
        unique: true
    },

    password: {
        type: String,
        required: true
    }

}, {
    timestamps: true
}));


// ==========================================
// AERONAVES
// ==========================================

const Aircraft = mongoose.model('Aircraft', new mongoose.Schema({

    owner: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
    },

    registration: {
        type: String,
        required: true
    },

    model: {
        type: String,
        required: true
    },

    manufacturer: {
        type: String,
        default: ''
    },

    airline: {
        type: String,
        default: ''
    },

    photo: {
        type: String,
        default: ''
    },

    seats: {
        type: Number,
        required: true,
        min: 0,
        max: 900
    },

    status: {
        type: String,
        required: true,
        enum: [
            'Operativo',
            'Mantenimiento',
            'Almacenado'
        ]
    }

}, {
    timestamps: true
}).index({

    owner: 1,
    registration: 1

}, {
    unique: true
}));


// ==========================================
// CATÁLOGO INTELIGENTE
// ==========================================

const Catalog = mongoose.model('Catalog', new mongoose.Schema({

    owner: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
    },

    registration: {
        type: String,
        required: true
    },

    model: {
        type: String,
        required: true
    },

    manufacturer: {
        type: String,
        default: ''
    },

    airline: {
        type: String,
        default: ''
    },

    seats: {
        type: Number,
        min: 0,
        max: 900
    }

}, {
    timestamps: true
}).index({

    owner: 1,
    registration: 1

}, {
    unique: true
}));


// ==========================================
// HISTORIAL ADMINISTRATIVO
// ==========================================

const History = mongoose.model('History', new mongoose.Schema({

    owner: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
    },

    action: String,

    registration: String,

    details: String

}, {
    timestamps: true
}));


// ==========================================
// FUNCIONES AUXILIARES
// ==========================================

const wrap = fn => (req, res, next) =>

    Promise.resolve(fn(req, res, next)).catch(next);


function fail(status, message) {

    return Object.assign(new Error(message), {
        status
    });
}


function clean(value, max = 100) {

    if (typeof value !== 'string' || value.length > max) {

        throw fail(400, 'Campo inválido.');
    }

    return value.trim();
}


// ==========================================
// DETECCIÓN AUTOMÁTICA DEL FABRICANTE
// ==========================================

function detectManufacturer(value) {

    const model = String(value || '').trim().toUpperCase();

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


// ==========================================
// GUARDAR AERONAVES EN EL CATÁLOGO
// ==========================================

async function rememberAircraft(owner, aircraft) {

    await Catalog.updateOne({

        owner,

        registration: aircraft.registration

    }, {

        $set: {

            model: aircraft.model,

            manufacturer:

                aircraft.manufacturer ||

                detectManufacturer(aircraft.model),

            airline: aircraft.airline || '',

            seats: aircraft.seats
        }

    }, {

        upsert: true,

        runValidators: true
    });
}


// ==========================================
// REGISTRAR HISTORIAL
// ==========================================

async function log(req, action, aircraft) {

    try {

        await rememberAircraft(req.user, aircraft);

    } catch (error) {

        console.error('Error de catálogo:', error.name);
    }

    try {

        await History.create({

            owner: req.user,

            action,

            registration: aircraft.registration,

            details: aircraft.model + ' · ' + aircraft.status
        });

    } catch (error) {

        console.error('Error de historial:', error.name);
    }
}


// ==========================================
// VALIDACIÓN DE USUARIOS
// ==========================================

function credentials(req, res, next) {

    const { email, password } = req.body || {};

    if (

        typeof email !== 'string' ||

        !/^\S+@\S+\.\S+$/.test(email.trim()) ||

        email.length > 254 ||

        typeof password !== 'string' ||

        password.length < 8 ||

        Buffer.byteLength(password) > 72

    ) {

        return next(fail(400, 'Correo o contraseña inválidos.'));
    }

    req.body.email = email.trim().toLowerCase();

    next();
}


// ==========================================
// AUTENTICACIÓN JWT
// ==========================================

async function auth(req, res, next) {

    try {

        const header = req.get('Authorization') || '';

        if (!header.startsWith('Bearer ')) {

            throw Error();
        }

        req.user = jwt.verify(header.slice(7), secret, {

            algorithms: ['HS256']

        }).sub;

        if (!mongoose.isValidObjectId(req.user)) {

            throw Error();
        }

        const account = await User.findById(req.user).select('role disabled');
        if (!account || account.disabled) throw Error();
        req.role = account.role || 'user';
        next();

    } catch {

        next(fail(401, 'Sesión inválida o expirada.'));
    }
}


// ==========================================
// VALIDACIÓN DE AERONAVES
// ==========================================

function validate(req, res, next) {

    try {

        const {

            registration,

            model,

            seats,

            status

        } = req.body || {};

        if (

            typeof registration !== 'string' ||

            !/^[A-Z0-9-]{3,15}$/i.test(registration.trim()) ||

            typeof model !== 'string' ||

            !model.trim() ||

            model.length > 100 ||

            !Number.isInteger(seats) ||

            seats < 0 ||

            seats > 900 ||

            ![
                'Operativo',
                'Mantenimiento',
                'Almacenado'
            ].includes(status)

        ) {

            throw fail(
                400,
                'Revisa matrícula, modelo, asientos y estado.'
            );
        }

        const manufacturer = clean(

            req.body.manufacturer ?? ''

        ) || detectManufacturer(model);

        const airline = clean(

            req.body.airline ?? ''
        );

        req.aircraft = {

            registration: registration.trim().toUpperCase(),

            model: model.trim(),

            manufacturer,

            airline,

            seats,

            status
        };

        next();

    } catch (error) {

        next(error);
    }
}


// ==========================================
// REGISTRO DE USUARIOS
// ==========================================

app.post('/api/auth/register', credentials, wrap(async (req, res) => {

    await User.create({

        name: clean(req.body.name ?? ''),

        email: req.body.email,

        password: await bcrypt.hash(req.body.password, 12)
    });

    res.status(201).json({

        message: 'Usuario registrado.'
    });
}));


// ==========================================
// INICIAR SESIÓN
// ==========================================

app.post('/api/auth/login', credentials, wrap(async (req, res) => {

    const user = await User.findOne({

        email: req.body.email
    });

    if (!user || user.disabled || !await bcrypt.compare(req.body.password, user.password)) {

        throw fail(401, 'Credenciales incorrectas.');
    }

    res.json({

        token: jwt.sign({

            sub: String(user._id)

        }, secret, {

            algorithm: 'HS256',

            expiresIn: '2h'
        }),

        email: user.email
    });
}));


// ==========================================
// CONSULTAR PERFIL
// ==========================================

app.get('/api/profile', auth, wrap(async (req, res) => {

    const user = await User.findById(req.user)

        .select('name email airlines role');

    if (!user) {

        throw fail(401, 'Cuenta no encontrada.');
    }

    res.json(user);
}));


// ==========================================
// EDITAR PERFIL
// ==========================================

app.put('/api/profile', auth, wrap(async (req, res) => {

    const name = clean(req.body.name ?? '');

    const user = await User.findByIdAndUpdate(

        req.user,

        {
            $set: { name }
        },

        {
            new: true
        }

    ).select('name email airlines role');

    if (!user) {

        throw fail(401, 'Cuenta no encontrada.');
    }

    res.json(user);
}));


// ==========================================
// AGREGAR AEROLÍNEAS
// ==========================================

app.post('/api/airlines', auth, wrap(async (req, res) => {

    const name = clean(req.body.name);

    if (!name) {

        throw fail(400, 'Escribe el nombre de la aerolínea.');
    }

    const user = await User.findByIdAndUpdate(

        req.user,

        {
            $addToSet: { airlines: name }
        },

        {
            new: true
        }

    ).select('airlines');

    if (!user) {

        throw fail(401, 'Cuenta no encontrada.');
    }

    res.json(user.airlines);
}));


// ==========================================
// CONSULTAR HISTORIAL ADMINISTRATIVO
// ==========================================

app.get('/api/history', auth, wrap(async (req, res) => {

    const history = await History.find({

        owner: req.user

    }).sort({

        createdAt: -1

    }).limit(200);

    res.json(history);
}));


// ==========================================
// BORRAR HISTORIAL ADMINISTRATIVO
// ==========================================

app.delete('/api/history', auth, wrap(async (req, res) => {

    const result = await History.deleteMany({

        owner: req.user
    });

    res.json({

        message: 'Historial eliminado correctamente.',

        deleted: result.deletedCount
    });
}));


// ==========================================
// CONSULTAR CATÁLOGO INTELIGENTE
// ==========================================

app.get('/api/catalog', auth, wrap(async (req, res) => {

    const fleet = await Aircraft.find({

        owner: req.user
    });

    // Incorporar aeronaves registradas antes
    // de la actualización del catálogo.

    if (fleet.length > 0) {

        await Catalog.bulkWrite(

            fleet.map(aircraft => ({

                updateOne: {

                    filter: {

                        owner: req.user,

                        registration: aircraft.registration
                    },

                    update: {

                        $setOnInsert: {

                            model: aircraft.model,

                            manufacturer:

                                aircraft.manufacturer ||

                                detectManufacturer(aircraft.model),

                            airline: aircraft.airline || '',

                            seats: aircraft.seats
                        }
                    },

                    upsert: true
                }
            }))
        );
    }

    const catalog = await Catalog.find({

        owner: req.user

    }).sort({

        registration: 1
    });

    res.json(catalog);
}));


// ==========================================
// PROTEGER INVENTARIO
// ==========================================

app.use('/api/aircraft', auth);


function filter(req) {

    if (!mongoose.isValidObjectId(req.params.id)) {

        throw fail(400, 'Identificador inválido.');
    }

    return {

        _id: req.params.id,

        owner: req.user
    };
}


// ==========================================
// CONSULTAR INVENTARIO
// ==========================================

app.get('/api/aircraft', wrap(async (req, res) => {

    const aircraft = await Aircraft.find({

        owner: req.user

    }).select('-photo').sort({

        createdAt: -1
    });

    res.json(aircraft);
}));


// ==========================================
// CONSULTAR UNA AERONAVE
// ==========================================

app.get('/api/aircraft/:id', wrap(async (req, res) => {

    const aircraft = await Aircraft.findOne(

        filter(req)

    ).select('-photo');

    if (!aircraft) {

        throw fail(404, 'Aeronave no encontrada.');
    }

    res.json(aircraft);
}));


// ==========================================
// REGISTRAR AERONAVE
// ==========================================

app.post('/api/aircraft', validate, wrap(async (req, res) => {

    const aircraft = await Aircraft.create({

        ...req.aircraft,

        owner: req.user
    });

    await log(req, 'Alta', aircraft);

    const result = aircraft.toObject();

    delete result.photo;

    res.status(201).json(result);
}));


// ==========================================
// EDITAR AERONAVE
// ==========================================

app.put('/api/aircraft/:id', validate, wrap(async (req, res) => {

    const previous = await Aircraft.findOne(filter(req));

    if (!previous) {

        throw fail(404, 'Aeronave no encontrada.');
    }

    // Conservar la matrícula anterior si se modifica.

    if (previous.registration !== req.aircraft.registration) {

        await rememberAircraft(req.user, previous);
    }

    const aircraft = await Aircraft.findOneAndUpdate(

        filter(req),

        {
            $set: req.aircraft
        },

        {
            new: true,

            runValidators: true
        }

    ).select('-photo');

    if (!aircraft) {

        throw fail(404, 'Aeronave no encontrada.');
    }

    await log(req, 'Edición', aircraft);

    res.json(aircraft);
}));


// ==========================================
// ELIMINAR AERONAVE
// ==========================================

app.delete('/api/aircraft/:id', wrap(async (req, res) => {

    const existing = await Aircraft.findOne(filter(req));

    if (!existing) {

        throw fail(404, 'Aeronave no encontrada.');
    }

    // Conservar los datos antes de eliminarla.

    await rememberAircraft(req.user, existing);

    const aircraft = await Aircraft.findOneAndDelete(filter(req));

    if (!aircraft) {

        throw fail(404, 'Aeronave no encontrada.');
    }

    await log(req, 'Baja', aircraft);

    res.json({

        message: 'Aeronave eliminada. Datos conservados en el catálogo.'
    });
}));


// ==========================================
// MANEJO DE ERRORES
// ==========================================


function requireAdmin(req, res, next) {
    if (req.role !== 'admin') return next(fail(403, 'Permisos insuficientes.'));
    next();
}
app.get('/api/admin/users', auth, requireAdmin, wrap(async (req,res) => {
    res.json(await User.find({}).select('name email role disabled createdAt').sort({email:1}).limit(500));
}));
app.patch('/api/admin/users/:id', auth, requireAdmin, wrap(async (req,res) => {
    if (!mongoose.isValidObjectId(req.params.id) || typeof req.body.disabled !== 'boolean') throw fail(400,'Datos inválidos.');
    if (String(req.user) === req.params.id) throw fail(400,'No puedes bloquear tu propia cuenta.');
    const user = await User.findOneAndUpdate({_id:req.params.id, role:{$ne:'admin'}}, {$set:{disabled:req.body.disabled}}, {new:true}).select('name email role disabled');
    if (!user) throw fail(404,'Usuario regular no encontrado.');
    res.json(user);
}));
async function fetchMetar(code, fetcher = globalThis.fetch) {
    if (typeof code !== 'string' || !/^[A-Z]{4}$/.test(code)) throw fail(400,'Introduce cuatro letras ICAO.');
    let response;
    try {
        response = await fetcher('https://aviationweather.gov/api/data/metar?ids='+encodeURIComponent(code)+'&format=json', {signal:AbortSignal.timeout(10000),headers:{'Accept':'application/json','User-Agent':'AeroFleetManager/3.0 academic'}});
        if (response.status === 204) throw fail(404,'No hay METAR disponible.');
        if (!response.ok) throw Error('upstream');
        const data = await response.json();
        if (!Array.isArray(data)) throw Error('invalid response');
        const m = data.find(x => x && x.icaoId === code && typeof x.rawOb === 'string');
        if (!m) throw fail(404,'No hay METAR disponible.');
        return {icao:code, raw:m.rawOb, temperature:m.temp ?? null, wind:m.wspd ?? null, direction:m.wdir ?? null, category:m.fltCat ?? null, observed:m.reportTime ?? null};
    } catch(e) {
        if (e.status === 404) throw e;
        throw fail(502,'Servicio meteorológico no disponible. Intenta más tarde.');
    }
}
const weatherCache = new Map();
app.get('/api/weather/:icao', auth, wrap(async (req,res) => {
    const code = req.params.icao.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) throw fail(400,'Introduce cuatro letras ICAO.');
    const cached = weatherCache.get(code);
    if (cached && Date.now()-cached.time < 60000) return res.json(cached.data);
    const data = await fetchMetar(code);
    if (weatherCache.size >= 100) weatherCache.delete(weatherCache.keys().next().value);
    weatherCache.set(code,{time:Date.now(),data});
    res.json(data);
}));

app.use((req, res, next) => {

    next(fail(404, 'Ruta no encontrada.'));
});


app.use((err, req, res, next) => {

    if (res.headersSent) {

        return next(err);
    }

    const status = err.code === 11000

        ? 409

        : err.name === 'ValidationError'

        ? 400

        : err.status || 500;

    if (status >= 500) {

        console.error(err.name);
    }

    res.status(status).json({

        error: status === 409

            ? 'Registro duplicado.'

            : status >= 500 && status !== 502

            ? 'Error interno del servidor.'

            : err.message
    });
});


// ==========================================
// INICIAR SERVIDOR
// ==========================================

async function start() {

    if (!secret || secret.length < 32 || !process.env.MONGODB_URI) {

        throw Error('Configura MONGODB_URI y JWT_SECRET.');
    }

    await mongoose.connect(process.env.MONGODB_URI);

    await Promise.all([

        User.init(),

        Aircraft.init(),

        History.init(),

        Catalog.init()
    ]);

    if (process.env.ADMIN_EMAIL) {
        const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
        await User.updateOne({email}, {$set: {role: 'admin'}});
    }
    const port = process.env.PORT || 3000;

    const server = app.listen(port, '0.0.0.0', () => {

        console.log('========================================');

        console.log('AEROFLEET MANAGER 3.0');

        console.log('MongoDB conectado');

        console.log('Catálogo inteligente activado');

        console.log('Administración de historial activada');

        console.log('AeroFleet disponible en puerto ' + port);

        console.log('========================================');
    });

    server.on('error', error => {

        if (error.code === 'EADDRINUSE') {

            console.error('El puerto ' + port + ' está ocupado.');

        } else {

            console.error(error.message);
        }

        process.exit(1);
    });
}


if (require.main === module) start().catch(error => {

    console.error('No se pudo iniciar:', error.message);

    process.exit(1);
});

module.exports = { app, User, Aircraft, Catalog, History, validate, auth, requireAdmin, detectManufacturer, fetchMetar };
